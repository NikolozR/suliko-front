"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, type Resolver } from "react-hook-form";
import { Form, FormField, FormItem, FormLabel, FormControl, FormMessage } from "@/features/ui/components/ui/form";
import { Button } from "@/features/ui/components/ui/button";
import { Input } from "@/features/ui/components/ui/input";
import { useState, useMemo, useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { useHydrated } from "@/shared/hooks/useHydrated";
import { Loader2, User } from "lucide-react";
import {
  register,
  login,
  sendCode,
  verifyCode,
  checkUserExists,
  loginWithGoogle,
} from "@/features/auth/services/authorizationService";
import GoogleButton from "./GoogleButton";
import SulikoLogo from "./SulikoLogo";
import { updateUserProfile } from "@/features/auth/services/userService";
import { UpdateUserProfile } from "@/features/auth/types/types.User";
import PasswordRecoveryModal from "@/features/auth/components/PasswordRecoveryModal";
import type { RegisterParams } from "@/features/auth/services/authorizationService";
import ErrorAlert from "./ErrorAlert";
import { useAuthStore } from "@/features/auth/store/authStore";
import { useUserStore } from "@/features/auth/store/userStore";
import { useRouter } from "@/i18n/navigation";
import { useTranslations, useLocale } from "next-intl";
import { generateDefaultName } from "@/shared/utils/generateDefaultName";
import { getRequiredVerificationMethod } from "@/shared/utils/domainUtils";
import { trackRegistrationStart, trackRegistrationComplete } from "../utils/metaPixel";
import { trackRegistrationServerEvent, trackRegistrationStartServerEvent } from "../utils/facebookServerEvents";
import PhoneVerificationSection from "./PhoneVerificationSection";
import EmailVerificationSection from "./EmailVerificationSection";
import PasswordSection from "./PasswordSection";
import NameSection from "./NameSection";
import TermsSection from "./TermsSection";
import RegistrationStepper from "./RegistrationStepper";
import {
  createLoginFormSchema,
  createRegisterFormSchema,
  LoginFormData,
  RegisterFormData,
} from "@/features/auth/types/types.Auth";

type RegistrationStep = 1 | 2 | 3;

// What the API enforces (VerificationCodeService): a code works for 10 minutes and
// stops working after 5 wrong tries. The API only answers valid or not, so the page
// counts both itself to tell the person which of the two happened.
const CODE_LIFETIME_MS = 10 * 60 * 1000;
const MAX_CODE_ATTEMPTS = 5;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface SulikoFormProps {
  /**
   * Where a successful sign-in or sign-up goes. Defaults to the translator
   * (`/document`); the Suliko Office gateway passes its own, which sends the
   * person on to Office instead.
   */
  onSignedIn?: () => void | Promise<void>;
  /** A line under the logo saying what signing in is for. */
  subtitle?: string;
  /**
   * The same line on the Register tab. Without it the Register tab kept
   * saying "Sign in to continue", which is not what it does.
   */
  registerSubtitle?: string;
}

const SulikoForm: React.FC<SulikoFormProps> = ({ onSignedIn, subtitle, registerSubtitle }) => {
  const t = useTranslations("Authorization");
  const tError = useTranslations("ErrorAlert");
  const locale = useLocale();
  const router = useRouter();
  const searchParams = useSearchParams();
  const refFromUrl = searchParams.get("ref") ?? "";
  // `?next=/admin`: where to go after signing in. Only a path on this site.
  const nextParam = searchParams.get("next") ?? "";
  const returnPath = /^\/(?!\/)[^\s\\:]*$/.test(nextParam) ? nextParam : null;
  const { setToken, setRefreshToken, triggerWelcomeModal } = useAuthStore();
  const fetchUserProfile = useUserStore((state) => state.fetchUserProfile);
  const setUserProfile = useUserStore((state) => state.setUserProfile);
  const [authError, setAuthError] = useState<string | null>(null);
  const finishSignIn = async () => {
    if (onSignedIn) {
      await onSignedIn();
    } else {
      router.push(returnPath ?? "/document");
    }
  };
  const [isLoginMode, setIsLoginMode] = useState(true);
  // `?mode=register` opens on registration — the link invitations and Suliko
  // Office's "create an account" send people to. Once, on arrival.
  const openedInMode = useRef(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const hydrated = useHydrated();
  const [registrationStep, setRegistrationStep] = useState<RegistrationStep>(1);
  const [isCodeSent, setIsCodeSent] = useState(false);
  const [isSendingCode, setIsSendingCode] = useState(false);
  const [resendTimer, setResendTimer] = useState(0);
  // The phone/email the current code was sent to. The code itself never reaches the browser.
  const [codeTarget, setCodeTarget] = useState<string>("");
  const [isCodeVerified, setIsCodeVerified] = useState(false);
  const [isCodeInvalid, setIsCodeInvalid] = useState(false);
  // Set once the current code can no longer be used; cleared when a new one is sent.
  const [deadCode, setDeadCode] = useState<"expired" | "attempts" | null>(null);
  const [codeSentAt, setCodeSentAt] = useState<number | null>(null);
  const failedAttempts = useRef(0);
  // The address, if any, the account check found already registered.
  const [emailTaken, setEmailTaken] = useState<string | null>(null);
  const [showPasswordRecovery, setShowPasswordRecovery] = useState(false);
  const [verificationMethod, setVerificationMethod] = useState<"phone" | "email" | null>(null);
  const [switchedToLoginNote, setSwitchedToLoginNote] = useState(false);
  const [noteVisible, setNoteVisible] = useState(false);

  const formSchema = useMemo(
    () =>
      isLoginMode
        ? createLoginFormSchema(t, locale)
        : createRegisterFormSchema(t, locale).refine(
          (data) => data.password === data.confirmPassword,
          {
            message: t("passwordsDoNotMatch"),
            path: ["confirmPassword"],
          }
        ),
    [t, locale, isLoginMode]
  );

  const form = useForm<LoginFormData | RegisterFormData>({
    // zod 4 types a union of two schemas apart from react-hook-form's single
    // value type; the schema itself is unchanged.
    resolver: zodResolver(formSchema as never) as unknown as Resolver<LoginFormData | RegisterFormData>,
    defaultValues: {
      identifier: "",
      mobile: "",
      password: "",
      firstname: "",
      lastname: "",
      email: "",
      confirmPassword: "",
      verificationCode: "",
      acceptTerms: false,
      acceptPrivacyPolicy: false,
      subscribeNewsletter: false,
      referralCode: refFromUrl,
    },
  });
  const [showReferral, setShowReferral] = useState(Boolean(refFromUrl));

  const verificationCode = form.watch("verificationCode");
  const emailValue = ((form.watch("email") as string | undefined) ?? "").trim();
  const emailIsTaken = emailTaken !== null && emailTaken === emailValue;

  // Once all six digits are in, ask the API whether the code is right.
  useEffect(() => {
    setIsCodeVerified(false);
    setIsCodeInvalid(false);
    if (isLoginMode || !codeTarget || deadCode || !verificationCode || verificationCode.length < 6) return;

    let cancelled = false;
    verifyCode(codeTarget, verificationCode)
      .then((valid) => {
        if (cancelled) return;
        setIsCodeVerified(valid);
        if (valid) return;
        failedAttempts.current += 1;
        if (codeSentAt !== null && Date.now() - codeSentAt >= CODE_LIFETIME_MS) {
          setDeadCode("expired");
        } else if (failedAttempts.current >= MAX_CODE_ATTEMPTS) {
          setDeadCode("attempts");
        } else {
          setIsCodeInvalid(true);
        }
      })
      .catch(() => {
        if (!cancelled) setIsCodeInvalid(true);
      });
    return () => {
      cancelled = true;
    };
  }, [verificationCode, codeTarget, isLoginMode, deadCode, codeSentAt]);

  // The code runs out while the person is still on the page, even on a later step.
  // Say so and go back to where a new one is sent.
  useEffect(() => {
    if (codeSentAt === null) return;
    const id = setTimeout(() => {
      setDeadCode((current) => current ?? "expired");
      setIsCodeVerified(false);
      setRegistrationStep(1);
    }, Math.max(0, codeSentAt + CODE_LIFETIME_MS - Date.now()));
    return () => clearTimeout(id);
  }, [codeSentAt]);

  // Does the typed address already have an account? Asked as soon as it looks like an
  // email, where it is typed: the verification box, or the details step for phone sign-ups.
  const emailBoxShown =
    !isLoginMode &&
    ((registrationStep === 1 && verificationMethod === "email" && !isCodeSent) ||
      (registrationStep === 2 && verificationMethod !== "email"));
  useEffect(() => {
    if (!emailBoxShown || !EMAIL_PATTERN.test(emailValue)) return;
    let cancelled = false;
    const id = setTimeout(() => {
      checkUserExists(emailValue)
        .then((exists) => {
          if (!cancelled) setEmailTaken(exists ? emailValue : null);
        })
        .catch(() => {
          // Not worth an error: sending the code and registering both refuse a taken address too.
        });
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(id);
    };
  }, [emailBoxShown, emailValue]);

  useEffect(() => {
    if (refFromUrl && !isLoginMode) {
      form.setValue("referralCode", refFromUrl);
    }
  }, [refFromUrl, isLoginMode, form]);

  useEffect(() => {
    if (!isLoginMode) {
      const requiredMethod = getRequiredVerificationMethod();
      if (requiredMethod && !verificationMethod) {
        setVerificationMethod(requiredMethod);
      }
    }
  }, [isLoginMode, verificationMethod]);

  useEffect(() => {
    if (switchedToLoginNote) {
      const id = setTimeout(() => setNoteVisible(true), 16);
      return () => clearTimeout(id);
    } else {
      setNoteVisible(false);
    }
  }, [switchedToLoginNote]);

  function resetRegistrationState() {
    setRegistrationStep(1);
    setAuthError(null);
    setSwitchedToLoginNote(false);
    setIsCodeSent(false);
    setIsSendingCode(false);
    setResendTimer(0);
    setCodeTarget("");
    setIsCodeVerified(false);
    setDeadCode(null);
    setCodeSentAt(null);
    failedAttempts.current = 0;
    setEmailTaken(null);
  }

  // A code was just sent (the first one or a new one): start counting afresh.
  function markCodeSent() {
    setCodeSentAt(Date.now());
    failedAttempts.current = 0;
    setDeadCode(null);
    setIsCodeInvalid(false);
    form.setValue("verificationCode", "");
  }

  function switchToLogin(identifier: string) {
    setIsLoginMode(true);
    resetRegistrationState();
    setVerificationMethod(null);
    form.setValue("identifier", identifier);
    setSwitchedToLoginNote(true);
  }

  useEffect(() => {
    if (openedInMode.current) return;
    openedInMode.current = true;
    if (searchParams.get("mode") === "register" && isLoginMode) toggleAuthMode();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- on arrival only
  }, []);

  function toggleAuthMode() {
    const newIsLoginMode = !isLoginMode;
    setIsLoginMode(newIsLoginMode);
    setSwitchedToLoginNote(false);
    resetRegistrationState();

    if (!newIsLoginMode) {
      const requiredMethod = getRequiredVerificationMethod();
      setVerificationMethod(requiredMethod);
      trackRegistrationStart();
      trackRegistrationStartServerEvent();
    } else {
      setVerificationMethod(null);
      form.setValue("identifier", "");
    }
  }

  async function handleSendPhoneCode() {
    const mobile = form.getValues("mobile");
    const valid = await form.trigger("mobile");
    if (!valid) return;

    if (!mobile || !mobile.trim()) {
      setAuthError(t("phoneNumberRequiredError"));
      return;
    }

    setIsSendingCode(true);
    setAuthError(null);
    setVerificationMethod("phone");

    try {
      await sendCode(mobile.trim(), undefined);
      setCodeTarget(mobile.trim());
      setIsCodeSent(true);
      markCodeSent();

      setResendTimer(30);
      const timer = setInterval(() => {
        setResendTimer((prev) => {
          if (prev <= 1) {
            clearInterval(timer);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : t("sendCodeError");
      if (errorMessage.includes("USER_ALREADY_REGISTERED")) {
        switchToLogin(mobile.trim());
      } else {
        console.error("Send phone code error:", errorMessage);
        setAuthError(tError("ups"));
      }
    } finally {
      setIsSendingCode(false);
    }
  }

  async function handleSendEmailCode() {
    const email = form.getValues("email");
    const valid = await form.trigger("email");
    if (!valid) return;

    if (!email || !email.trim()) {
      setAuthError(t("emailRequiredError"));
      return;
    }
    if (emailIsTaken) return;

    setIsSendingCode(true);
    setAuthError(null);
    setVerificationMethod("email");

    try {
      await sendCode(undefined, email.trim());
      setCodeTarget(email.trim());
      setIsCodeSent(true);
      markCodeSent();

      setResendTimer(30);
      const timer = setInterval(() => {
        setResendTimer((prev) => {
          if (prev <= 1) {
            clearInterval(timer);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : t("sendCodeError");
      if (errorMessage.includes("USER_ALREADY_REGISTERED")) {
        switchToLogin(email.trim());
      } else {
        console.error("Send email code error:", errorMessage);
        setAuthError(tError("ups"));
      }
    } finally {
      setIsSendingCode(false);
    }
  }

  async function handleResendCode() {
    if (resendTimer > 0) return;
    if (verificationMethod === "phone") {
      await handleSendPhoneCode();
    } else if (verificationMethod === "email") {
      await handleSendEmailCode();
    }
  }

  const isEmail = (value: string): boolean => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(value.trim());
  };

  async function handleContinueStep1() {
    if (!isCodeVerified) return;
    setRegistrationStep(2);
  }

  async function handleContinueStep2() {
    const fields: Array<keyof RegisterFormData> = ["firstname", "lastname"];
    if (verificationMethod !== "email") fields.push("email");
    const valid = await form.trigger(fields);
    if (!valid) return;
    if (verificationMethod !== "email" && emailIsTaken) return;
    setRegistrationStep(3);
  }

  async function onSubmit(values: LoginFormData | RegisterFormData) {
    setAuthError(null);
    setIsSubmitting(true);
    try {
      if (isLoginMode) {
        const loginValues = values as LoginFormData;
        const identifier = loginValues.identifier?.trim() || "";
        const isEmailValue = isEmail(identifier);
        const data = await login({
          phoneNumber: isEmailValue ? undefined : identifier,
          email: isEmailValue ? identifier : undefined,
          password: loginValues.password,
        });
        setToken(data.token);
        setRefreshToken(data.refreshToken);

        try {
          await fetchUserProfile();
          const profileState = useUserStore.getState().userProfile;
          if (profileState && profileState.hasSeenRegistrationBonus === false) {
            await updateUserProfile({ id: profileState.id, hasSeenRegistrationBonus: true });
            setUserProfile({ ...profileState, hasSeenRegistrationBonus: true });
            triggerWelcomeModal();
          }
        } catch (profileError) {
          console.error("Failed to check/update registration bonus flag:", profileError);
        }
        await finishSignIn();
      } else {
        const registerValues = values as RegisterFormData;
        if (!isCodeSent || !verificationMethod) {
          setAuthError(t("pleaseSendCodeFirst"));
          return;
        }
        if (!registerValues.verificationCode) {
          setAuthError(t("pleaseEnterVerificationCode"));
          return;
        }
        // Checked by the API (verify-code), and again when registering.
        if (!isCodeVerified) {
          setAuthError(t("incorrectVerificationCode"));
          return;
        }

        const phoneNumber = verificationMethod === "phone" ? registerValues.mobile : undefined;
        const email = registerValues.email;

        if (!phoneNumber && !email) {
          setAuthError("Either phone number or email must be verified");
          return;
        }

        const data = await register({
          phoneNumber: phoneNumber || "",
          password: registerValues.password,
          firstname: registerValues.firstname || generateDefaultName(),
          lastname: registerValues.lastname || "",
          email: email,
          verificationCode: registerValues.verificationCode,
          subscribeNewsletter: registerValues.subscribeNewsletter,
          referralCode: registerValues.referralCode?.trim() || undefined,
        } as RegisterParams);

        trackRegistrationComplete();

        await trackRegistrationServerEvent({
          phone: phoneNumber || undefined,
          email,
        });

        setToken(data.token);
        setRefreshToken(data.refreshToken);

        try {
          await fetchUserProfile();
          const profileState = useUserStore.getState().userProfile;
          if (profileState) {
            const updatePayload: UpdateUserProfile = {
              id: profileState.id,
              firstName: profileState.firstName,
              lastName: profileState.lastName,
              phoneNUmber: profileState.phoneNUmber,
              email: email || profileState.email,
            };
            await updateUserProfile(updatePayload);
            setUserProfile({ ...profileState, ...updatePayload });
          }
        } catch (syncError) {
          console.error("Failed to sync profile after registration:", syncError);
        }

        triggerWelcomeModal();
        await finishSignIn();
      }
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error
          ? error.message
          : "Authentication failed, Invalid credentials";

      console.error("Authentication error:", errorMessage);

      if (!isLoginMode && errorMessage.includes("REGISTRATION_SUCCESS_LOGIN_FAILED")) {
        // Registration succeeded but auto-login failed — switch to login view
        resetRegistrationState();
        setIsLoginMode(true);
        form.setValue("identifier", "");
        setAuthError(t("registrationSuccessLoginFailed") || "Registration complete! Please sign in.");
      } else if (!isLoginMode && errorMessage.includes("უკვე რეგისტრირებულია")) {
        setAuthError(t("alreadyRegistered"));
      } else if (isLoginMode && errorMessage.includes("ვერ მოიძებნა")) {
        setAuthError(t("accountNotFound"));
      } else {
        setAuthError(tError("ups"));
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  const handlePhoneChange = () => {
    setSwitchedToLoginNote(false);
    if (isCodeSent && verificationMethod === "phone") {
      setIsCodeSent(false);
      setCodeSentAt(null);
      setDeadCode(null);
      failedAttempts.current = 0;
      setIsCodeVerified(false);
      setCodeTarget("");
      setResendTimer(0);
      const requiredMethod = getRequiredVerificationMethod();
      if (!requiredMethod) {
        setVerificationMethod(null);
      }
      form.setValue("verificationCode", "");
    }
  };

  const handleEmailChange = () => {
    setSwitchedToLoginNote(false);
    if (isCodeSent && verificationMethod === "email") {
      setIsCodeSent(false);
      setCodeSentAt(null);
      setDeadCode(null);
      failedAttempts.current = 0;
      setIsCodeVerified(false);
      setCodeTarget("");
      setResendTimer(0);
      const requiredMethod = getRequiredVerificationMethod();
      if (!requiredMethod) {
        setVerificationMethod(null);
      }
      form.setValue("verificationCode", "");
    }
  };

  async function handleGoogleSuccess(credentialResponse: { credential?: string }) {
    if (!credentialResponse.credential) return;
    setAuthError(null);
    setIsSubmitting(true);
    try {
      // Only used by the backend if this Google account is new.
      const referralCode = (form.getValues("referralCode") as string | undefined)?.trim() || refFromUrl;
      const data = await loginWithGoogle(credentialResponse.credential, referralCode);
      setToken(data.token);
      setRefreshToken(data.refreshToken);
      await fetchUserProfile();
      const profileState = useUserStore.getState().userProfile;
      if (profileState && profileState.hasSeenRegistrationBonus === false) {
        await updateUserProfile({ id: profileState.id, hasSeenRegistrationBonus: true });
        setUserProfile({ ...profileState, hasSeenRegistrationBonus: true });
        triggerWelcomeModal();
      }
      await finishSignIn();
    } catch (error) {
      console.error("Google login error:", error);
      setAuthError(tError("ups"));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <>
      {authError && (
        <ErrorAlert
          message={authError}
          onClose={() => setAuthError(null)}
        />
      )}

      {/* Acrylic card */}
      <div className="
        w-[92%] sm:w-full max-w-[480px] z-[2] my-8
        backdrop-blur-xl backdrop-saturate-150
        bg-white/65 dark:bg-white/[0.06]
        border border-white/60 dark:border-white/[0.12]
        rounded-2xl shadow-float-3 dark:shadow-black/40
        py-8 px-6 sm:px-8
      ">
        <Form {...form}>
          <div className="flex flex-col items-center">
            {/* Logo */}
            <div className="mb-6">
              <SulikoLogo width={90} className="mx-auto" />
              {(isLoginMode ? subtitle : registerSubtitle ?? subtitle) && (
                <p className="mt-3 text-center text-sm text-muted-foreground">
                  {isLoginMode ? subtitle : registerSubtitle ?? subtitle}
                </p>
              )}
            </div>

            {/* Tab switcher */}
            <div className="mb-6 bg-muted rounded-xl p-1 flex w-full">
              <button
                type="button"
                onClick={() => !isLoginMode && toggleAuthMode()}
                className={`cursor-pointer flex-1 py-2.5 px-4 rounded-lg text-sm font-medium transition-all ${isLoginMode
                  ? "bg-suliko-default-color text-white shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
                  }`}
              >
                {t("login")}
              </button>
              <button
                type="button"
                onClick={() => isLoginMode && toggleAuthMode()}
                className={`cursor-pointer flex-1 py-2.5 px-4 rounded-lg text-sm font-medium transition-all ${!isLoginMode
                  ? "bg-suliko-default-color text-white shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
                  }`}
              >
                {t("register")}
              </button>
            </div>
            {!isLoginMode && (<div className="w-full mb-5">
              <GoogleButton
                onSuccess={handleGoogleSuccess}
                onError={() => setAuthError(t("ErrorAlert.ups") || "Error detected")}
                label={t("orContinueWith") || "Continue with Google"}
              />
            </div>)}
            {/* Referral code — before the sign-up method is chosen, so it applies to Google too.
                Behind a link unless a ?ref= link already filled it: as the first
                box on the form, an optional code read as a required step. */}
            {!isLoginMode && registrationStep === 1 && !showReferral && (
              <div className="w-full mb-5 text-center">
                <button
                  type="button"
                  onClick={() => setShowReferral(true)}
                  className="cursor-pointer text-sm text-accent-text underline-offset-4 hover:underline"
                >
                  {t("haveReferralCode")}
                </button>
              </div>
            )}
            {!isLoginMode && registrationStep === 1 && showReferral && (
              <div className="w-full mb-5">
                <FormField
                  control={form.control}
                  name="referralCode"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="font-semibold dark:text-white">
                        {t("referralCode")} <span className="text-muted-foreground text-xs ml-1">({t("optional")})</span>
                      </FormLabel>
                      <FormControl>
                        <Input
                          placeholder={t("referralCodePlaceholder")}
                          className="border-2 shadow-md dark:border-slate-600"
                          autoComplete="off"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            )}
            {/* Subtitle */}
            <div className="pb-5 w-full">
              <p className="text-center text-[0.85rem] lg:text-[0.95rem] text-muted-foreground">
                {isLoginMode ? t("welcomeBack") : t("description")}
              </p>
            </div>

            {/* Registration stepper */}
            {!isLoginMode && (
              <div className="w-full mb-4">
                <RegistrationStepper currentStep={registrationStep} />
              </div>
            )}

            {/* Form */}
            <form
              method="post"
              onSubmit={(e) => {
                e.preventDefault();
                form.handleSubmit(
                  (data) => { onSubmit(data); },
                  (errors) => { console.log("Form validation failed:", errors); }
                )(e);
              }}
              className="flex flex-col gap-6 w-full"
            >
              {/* LOGIN fields */}
              {isLoginMode && (
                <>
                  <FormField
                    control={form.control}
                    name="identifier"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="font-semibold dark:text-white">
                          {t("phoneNumberOrEmail") || "Phone Number or Email"}{" "}
                          <span className="text-red-700 dark:text-red-400">*</span>
                        </FormLabel>
                        {/* FormControl must wrap the input itself: it carries the id the label points at. */}
                        <div className="relative">
                          <User
                            size={15}
                            className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none"
                          />
                          <FormControl>
                            <Input
                              placeholder={t("phoneNumberOrEmailPlaceholder") || "Enter phone number or email"}
                              className="border-2 shadow-md dark:border-slate-600 pl-9"
                              autoComplete="username"
                              {...field}
                            />
                          </FormControl>
                        </div>
                        <FormMessage />
                        {switchedToLoginNote && (
                          <div
                            className={`flex items-center gap-2 mt-1 px-3 py-2 rounded-lg bg-blue-600/75 dark:bg-blue-700/65 border border-blue-500/50 backdrop-blur-sm transition-all duration-300 ease-out ${noteVisible ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-1"}`}
                          >
                            <span className="shrink-0">ℹ️</span>
                            <p className="text-xs text-white font-medium">
                              {t("alreadyRegistered")}
                            </p>
                          </div>
                        )}
                      </FormItem>
                    )}
                  />
                  <PasswordSection
                    form={form}
                    isLoginMode={isLoginMode}
                    onForgotPassword={() => setShowPasswordRecovery(true)}
                  />
                  <Button
                    className="bg-suliko-default-color cursor-pointer hover:bg-suliko-default-hover-color dark:text-white"
                    type="submit"
                    disabled={isSubmitting || !hydrated}
                  >
                    {isSubmitting ? (
                      <span className="flex items-center gap-2">
                        <Loader2 size={16} className="animate-spin" />
                        {t("pleaseWait") || "Please wait…"}
                      </span>
                    ) : (
                      t("login")
                    )}
                  </Button>
                  <div className="flex items-center gap-3">
                    <div className="flex-1 h-px bg-border" />
                    <span className="text-xs text-muted-foreground">{t("orWithCredentials") || "or"}</span>
                    <div className="flex-1 h-px bg-border" />
                  </div>
                  <GoogleButton
                    onSuccess={handleGoogleSuccess}
                    onError={() => setAuthError(t("ErrorAlert.ups") || "Error detected")}
                    label={t("orContinueWith") || "Continue with Google"}
                  />
                </>
              )}

              {/* REGISTRATION step 1 — verify */}
              {!isLoginMode && registrationStep === 1 && (
                <>
                  {!verificationMethod && !getRequiredVerificationMethod() && (
                    <div className="flex flex-col gap-4 w-full">
                      <p className="text-center text-base font-medium text-foreground mb-2">
                        {t("chooseVerificationMethod")}
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full">
                        <button
                          type="button"
                          onClick={() => setVerificationMethod("phone")}
                          className="group relative flex flex-col items-center justify-center p-6 border-2 border-border rounded-xl hover:border-suliko-default-color transition-[border-color,box-shadow] duration-200 hover:shadow-md bg-card cursor-pointer"
                        >
                          <div className="text-4xl mb-3">📱</div>
                          <div className="text-lg font-semibold text-foreground mb-1">
                            {t("verifyWithPhone")}
                          </div>
                          <div className="text-xs text-center text-muted-foreground">
                            {t("phoneVerificationDescription")}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => setVerificationMethod("email")}
                          className="group relative flex flex-col items-center justify-center p-6 border-2 border-border rounded-xl hover:border-suliko-default-color transition-[border-color,box-shadow] duration-200 hover:shadow-md bg-card cursor-pointer"
                        >
                          <div className="text-4xl mb-3">📧</div>
                          <div className="text-lg font-semibold text-foreground mb-1">
                            {t("verifyWithEmail")}
                          </div>
                          <div className="text-xs text-center text-muted-foreground">
                            {t("emailVerificationDescription")}
                          </div>
                        </button>
                      </div>
                    </div>
                  )}

                  {verificationMethod === "phone" && (
                    <>
                      <PhoneVerificationSection
                        form={form}
                        isLoginMode={false}
                        onPhoneChange={handlePhoneChange}
                        onSendCode={handleSendPhoneCode}
                        isCodeSent={isCodeSent}
                        isSendingCode={isSendingCode}
                        resendTimer={resendTimer}
                        onResendCode={handleResendCode}
                        isCodeVerified={isCodeVerified}
                        isCodeInvalid={isCodeInvalid}
                        deadCode={deadCode}
                      />
                      {!isCodeSent && !getRequiredVerificationMethod() && (
                        <button
                          type="button"
                          onClick={() => {
                            setVerificationMethod(null);
                            form.setValue("mobile", "");
                          }}
                          className="text-sm text-muted-foreground hover:text-accent-text transition-colors underline"
                        >
                          {t("changeVerificationMethod")}
                        </button>
                      )}
                    </>
                  )}

                  {verificationMethod === "email" && (
                    <>
                      <EmailVerificationSection
                        form={form}
                        onEmailChange={handleEmailChange}
                        onSendCode={handleSendEmailCode}
                        isCodeSent={isCodeSent}
                        isSendingCode={isSendingCode}
                        resendTimer={resendTimer}
                        onResendCode={handleResendCode}
                        isCodeVerified={isCodeVerified}
                        isCodeInvalid={isCodeInvalid}
                        deadCode={deadCode}
                        emailTaken={emailIsTaken}
                        onSignIn={() => switchToLogin(emailValue)}
                      />
                      {!isCodeSent && !getRequiredVerificationMethod() && (
                        <button
                          type="button"
                          onClick={() => {
                            setVerificationMethod(null);
                            form.setValue("email", "");
                          }}
                          className="text-sm text-muted-foreground hover:text-accent-text transition-colors underline"
                        >
                          {t("changeVerificationMethod")}
                        </button>
                      )}
                    </>
                  )}

                  <Button
                    type="button"
                    className="bg-suliko-default-color cursor-pointer hover:bg-suliko-default-hover-color dark:text-white"
                    disabled={!isCodeVerified}
                    onClick={handleContinueStep1}
                  >
                    {t("continue") || "Continue"}
                  </Button>
                </>
              )}

              {/* REGISTRATION step 2 — personal info */}
              {!isLoginMode && registrationStep === 2 && (
                <>
                  <NameSection
                    form={form}
                    hideEmail={verificationMethod === "email"}
                    emailTaken={emailIsTaken}
                    onSignIn={() => switchToLogin(emailValue)}
                  />
                  {verificationMethod === "email" && (
                    <div className="flex items-center gap-2 p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
                      <span className="text-blue-600 dark:text-blue-400">ℹ️</span>
                      <p className="text-xs text-blue-700 dark:text-blue-300">
                        {t("phoneWillBeAskedLater")}
                      </p>
                    </div>
                  )}
                  <div className="flex gap-3">
                    <Button
                      type="button"
                      variant="outline"
                      className="flex-1"
                      onClick={() => setRegistrationStep(1)}
                    >
                      {t("back") || "Back"}
                    </Button>
                    <Button
                      type="button"
                      className="flex-1 bg-suliko-default-color cursor-pointer hover:bg-suliko-default-hover-color dark:text-white"
                      onClick={handleContinueStep2}
                    >
                      {t("continue") || "Continue"}
                    </Button>
                  </div>
                </>
              )}

              {/* REGISTRATION step 3 — password + terms + submit */}
              {!isLoginMode && registrationStep === 3 && (
                <>
                  <PasswordSection form={form} isLoginMode={false} />
                  <TermsSection form={form} />
                  <div className="flex gap-3">
                    <Button
                      type="button"
                      variant="outline"
                      className="flex-1"
                      onClick={() => setRegistrationStep(2)}
                    >
                      {t("back") || "Back"}
                    </Button>
                    <Button
                      className="flex-1 bg-suliko-default-color cursor-pointer hover:bg-suliko-default-hover-color dark:text-white"
                      type="submit"
                      disabled={isSubmitting || !hydrated}
                    >
                      {isSubmitting ? (
                        <span className="flex items-center gap-2">
                          <Loader2 size={16} className="animate-spin" />
                          {t("pleaseWait") || "Please wait…"}
                        </span>
                      ) : (
                        t("register")
                      )}
                    </Button>
                  </div>
                </>
              )}
            </form>
          </div>
        </Form>
      </div>{/* end acrylic card */}

      <PasswordRecoveryModal
        isOpen={showPasswordRecovery}
        onClose={() => setShowPasswordRecovery(false)}
      />
    </>
  );
};

export default SulikoForm;
