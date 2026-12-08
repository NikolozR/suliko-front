import SulikoForm from "@/shared/components/SulikoForm";
import CrispChatButton from "@/shared/components/CrispChatButton";
import { AuthPage } from "@/shared/auth-ui/components";

export default function SignIn() {
  return (
    <AuthPage>
      <SulikoForm />
      <CrispChatButton />
    </AuthPage>
  );
}
