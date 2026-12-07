import { useTranslations } from "next-intl";

/** Shown under the email box as soon as the address turns out to have an account. */
const EmailTakenNotice = ({ onSignIn }: { onSignIn: () => void }) => {
  const t = useTranslations("Authorization");

  return (
    <p role="alert" className="mt-1 text-sm text-red-700 dark:text-red-400">
      {t("emailAlreadyRegistered")}{" "}
      <button
        type="button"
        onClick={onSignIn}
        className="cursor-pointer font-medium underline underline-offset-2"
      >
        {t("signInInstead")}
      </button>
    </p>
  );
};

export default EmailTakenNotice;
