import { Suspense } from "react";
import type { Metadata } from "next";

import { AuthPage } from "@/shared/auth-ui/components";
import OfficeSignOut from "@/features/sulikoOffice/components/OfficeSignOut";

export const metadata: Metadata = {
  title: "Sign out | Suliko",
  robots: { index: false, follow: false },
};

/** Sign-out from Suliko Office, carried on to suliko.ge. See OfficeSignOut. */
export default function OfficeSignOutPage() {
  return (
    <AuthPage>
      <Suspense fallback={null}>
        <OfficeSignOut />
      </Suspense>
    </AuthPage>
  );
}
