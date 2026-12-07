import { Button } from "@/features/ui/components/ui/button";
import { useTranslations } from "next-intl";

export type CodeProblem = "wrong" | "expired" | "attempts";

interface Props {
  problem: CodeProblem;
  resendTimer: number;
  isSending: boolean;
  onResend: () => void;
}

/**
 * What is wrong with the code that was typed. A code that is dead (expired, or used
 * up by wrong tries) says so and offers the new one right here, not only in the
 * "didn't receive it?" row below.
 */
const VerificationCodeProblem = ({ problem, resendTimer, isSending, onResend }: Props) => {
  const t = useTranslations("Authorization");

  if (problem === "wrong") {
    return (
      <p role="alert" className="text-sm text-red-700 dark:text-red-400 w-full text-center">
        {t("incorrectVerificationCode")}
      </p>
    );
  }

  return (
    <div
      role="alert"
      className="w-full flex flex-col items-center gap-2 rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/30 p-3"
    >
      <p className="text-sm text-red-700 dark:text-red-400 text-center">
        {problem === "expired" ? t("verificationCodeExpired") : t("codeAttemptsExceeded")}
      </p>
      <Button type="button" onClick={onResend} disabled={resendTimer > 0 || isSending}>
        {resendTimer > 0 ? `${t("resendIn")} ${resendTimer}s` : t("sendNewCode")}
      </Button>
    </div>
  );
};

export default VerificationCodeProblem;
