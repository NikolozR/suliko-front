import { CheckCircle, XCircle } from "lucide-react";
import { useTranslations } from "next-intl";

export type PasswordRule = "length" | "lower" | "upper" | "digit" | "special";

const TESTS: Record<PasswordRule, (value: string) => boolean> = {
  length: (v) => v.length >= 8,
  lower: (v) => /[a-z]/.test(v),
  upper: (v) => /[A-Z]/.test(v),
  digit: (v) => /\d/.test(v),
  special: (v) => /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(v),
};

const LABEL_KEYS: Record<PasswordRule, string> = {
  length: "passwordHintLength",
  lower: "passwordHintLower",
  upper: "passwordHintUpper",
  digit: "passwordHintDigit",
  special: "passwordHintSpecial",
};

/**
 * The password rules, written out before anyone types: each line ticks off as the
 * password meets it. `rules` must match the schema the form validates against.
 */
const PasswordRequirements = ({ value, rules }: { value: string; rules: PasswordRule[] }) => {
  const t = useTranslations("Authorization");

  return (
    <div className="mb-2">
      <p className="text-xs font-medium text-foreground mb-1">{t("passwordRequirementsTitle")}</p>
      <ul className="flex flex-col gap-1">
        {rules.map((rule) => {
          const met = TESTS[rule](value);
          return (
            <li key={rule} className="flex items-center gap-1.5 text-xs">
              {met ? (
                <CheckCircle size={13} className="text-green-500 shrink-0" aria-hidden="true" />
              ) : (
                <XCircle size={13} className="text-muted-foreground shrink-0" aria-hidden="true" />
              )}
              <span className={met ? "text-green-600 dark:text-green-400" : "text-muted-foreground"}>
                {t(LABEL_KEYS[rule])}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

export default PasswordRequirements;
