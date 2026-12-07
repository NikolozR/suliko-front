import { ArrowRight, UserCheck } from "lucide-react";
import { useTranslations } from "next-intl";

/**
 * Shown under the email box as soon as the address turns out to have an account.
 * Not an error: the person did nothing wrong, there is a way forward, so it is a
 * calm card with the way forward as a button instead of red text and a link.
 */
const EmailTakenNotice = ({ onSignIn }: { onSignIn: () => void }) => {
  const t = useTranslations("Authorization");

  return (
    <div
      role="alert"
      className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-sky-200 bg-white p-3 shadow-sm dark:border-sky-500/30 dark:bg-slate-900"
    >
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300">
        <UserCheck className="size-4" aria-hidden="true" />
      </span>
      <p className="min-w-0 flex-1 basis-40 text-sm leading-snug text-slate-900 dark:text-slate-50">
        {t("emailAlreadyRegistered")}
      </p>
      <button
        type="button"
        onClick={onSignIn}
        className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-sky-600 px-3.5 py-1.5 text-sm font-medium text-white transition-colors hover:bg-sky-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
      >
        {t("signInInstead")}
        <ArrowRight className="size-3.5" aria-hidden="true" />
      </button>
    </div>
  );
};

export default EmailTakenNotice;
