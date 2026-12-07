import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/features/ui/components/ui/form";
import { Input } from "@/features/ui/components/ui/input";
import { UseFormReturn } from "react-hook-form";
import { useTranslations } from "next-intl";
import { LoginFormData, RegisterFormData } from "@/features/auth/types/types.Auth";
import EmailTakenNotice from "./EmailTakenNotice";

interface NameSectionProps {
  form: UseFormReturn<LoginFormData | RegisterFormData>;
  hideEmail?: boolean;
  /** An account with the typed address already exists. */
  emailTaken?: boolean;
  onSignIn?: () => void;
}

const NameSection = ({ form, hideEmail = false, emailTaken = false, onSignIn }: NameSectionProps) => {
  const t = useTranslations('Authorization');

  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-4">
        <FormField
          control={form.control}
          name="firstname"
          render={({ field }) => (
            <FormItem className="flex-1">
              <FormLabel className="font-semibold dark:text-white">{t('firstname')}</FormLabel>
              <FormControl>
                <Input
                  placeholder={t('firstnamePlaceholder')}
                  className="border-2 shadow-md dark:border-slate-600"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="lastname"
          render={({ field }) => (
            <FormItem className="flex-1">
              <FormLabel className="font-semibold dark:text-white">{t('lastname')}</FormLabel>
              <FormControl>
                <Input
                  placeholder={t('lastnamePlaceholder')}
                  className="border-2 shadow-md dark:border-slate-600"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>
      {!hideEmail && (
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="font-semibold dark:text-white">{t('email')} <span className="text-red-700 dark:text-red-400">*</span></FormLabel>
              <FormControl>
                <Input
                  type="email"
                  placeholder={t('emailPlaceholder') || "example@email.com"}
                  className="border-2 shadow-md dark:border-slate-600"
                  {...field}
                />
              </FormControl>
              <FormMessage />
              {emailTaken && onSignIn && <EmailTakenNotice onSignIn={onSignIn} />}
            </FormItem>
          )}
        />
      )}
    </div>
  );
};

export default NameSection; 