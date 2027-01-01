import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/features/ui/components/ui/form";
import { Input } from "@/features/ui/components/ui/input";
import { Eye, EyeOff, Lock } from "lucide-react";
import { UseFormReturn, useWatch } from "react-hook-form";
import { useTranslations } from "next-intl";
import { LoginFormData, RegisterFormData } from "@/features/auth/types/types.Auth";
import { useState } from "react";
import PasswordRequirements, { type PasswordRule } from "./PasswordRequirements";

interface PasswordSectionProps {
  form: UseFormReturn<LoginFormData | RegisterFormData>;
  isLoginMode: boolean;
  onForgotPassword?: () => void;
}

const PasswordSection = ({ form, isLoginMode, onForgotPassword }: PasswordSectionProps) => {
  const t = useTranslations("Authorization");
  const tA = useTranslations("A11y");
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [isConfirmPasswordVisible, setIsConfirmPasswordVisible] = useState(false);

  const passwordValue = useWatch({ control: form.control, name: "password" }) as string ?? "";

  // Same three rules as createRegisterFormSchema.
  const rules: PasswordRule[] = ["length", "digit", "special"];

  return (
    <>
      <FormField
        control={form.control}
        name="password"
        render={({ field }) => (
          <FormItem className="relative">
            <div className="flex min-h-4 items-center">
              <FormLabel className="font-semibold dark:text-white">
                {t("password")} <span className="text-red-700 dark:text-red-400">*</span>
              </FormLabel>
            </div>
            {/* The rules come before the box, so they are known before anyone types. */}
            {!isLoginMode && <PasswordRequirements value={passwordValue} rules={rules} />}
            {/* FormControl must wrap the input itself: it carries the id the label points at. */}
            <div className="relative w-full">
                <Lock
                  size={15}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none"
                />
                <FormControl>
                  <Input
                    className="border-2 shadow-md dark:border-slate-600 pl-9 pr-10"
                    type={isPasswordVisible ? "text" : "password"}
                    autoComplete={isLoginMode ? "current-password" : "new-password"}
                    placeholder={t("passwordPlaceholder")}
                    {...field}
                  />
                </FormControl>
                <button
                  type="button"
                  aria-label={isPasswordVisible ? tA("hidePassword") : tA("showPassword")}
                  aria-pressed={isPasswordVisible}
                  className="absolute right-1 top-1/2 -translate-y-1/2 p-2 pointer-coarse:p-3.5 rounded-md text-muted-foreground hover:text-foreground transition-colors"
                  onClick={() => setIsPasswordVisible((p) => !p)}
                >
                  {isPasswordVisible ? <Eye size={16} /> : <EyeOff size={16} />}
                </button>
              </div>
            <FormMessage />
            {/* After the input in the page, so Tab goes from the login field to the
                password; drawn on the label row, to the right. */}
            {isLoginMode && onForgotPassword && (
              <button
                type="button"
                onClick={onForgotPassword}
                className="absolute right-0 top-0 -my-2 py-2 pointer-coarse:-my-3.5 pointer-coarse:py-3.5 text-xs font-medium text-accent-text dark:text-blue-300 hover:underline cursor-pointer"
              >
                {t("forgotPassword")}
              </button>
            )}
          </FormItem>
        )}
      />

      {!isLoginMode && (
        <FormField
          control={form.control}
          name="confirmPassword"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="font-semibold dark:text-white">
                {t("confirmPassword")} <span className="text-red-700 dark:text-red-400">*</span>
              </FormLabel>
              <div className="relative w-full">
                  <Lock
                    size={15}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none"
                  />
                  <FormControl>
                    <Input
                      className="border-2 shadow-md dark:border-slate-600 pl-9 pr-10"
                      type={isConfirmPasswordVisible ? "text" : "password"}
                      autoComplete="new-password"
                      placeholder={t("confirmPasswordPlaceholder")}
                      {...field}
                    />
                  </FormControl>
                  <button
                    type="button"
                      aria-label={isConfirmPasswordVisible ? tA("hidePassword") : tA("showPassword")}
                    aria-pressed={isConfirmPasswordVisible}
                    className="absolute right-1 top-1/2 -translate-y-1/2 p-2 pointer-coarse:p-3.5 rounded-md text-muted-foreground hover:text-foreground transition-colors"
                    onClick={() => setIsConfirmPasswordVisible((p) => !p)}
                  >
                    {isConfirmPasswordVisible ? <Eye size={16} /> : <EyeOff size={16} />}
                  </button>
                </div>
              <FormMessage />
            </FormItem>
          )}
        />
      )}
    </>
  );
};

export default PasswordSection;
