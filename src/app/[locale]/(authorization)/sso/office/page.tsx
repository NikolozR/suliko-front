import { Suspense } from "react";
import type { Metadata } from "next";

import { AuthPage } from "@/shared/auth-ui/components";
import OfficeSsoGateway from "@/features/sulikoOffice/components/OfficeSsoGateway";

export const metadata: Metadata = {
  title: "Suliko Office | Suliko",
  robots: { index: false, follow: false },
};

/** Sign-in to Suliko Office (office.suliko.ge) through suliko.ge. See OfficeSsoGateway. */
export default function OfficeSsoPage() {
  return (
    <AuthPage>
      <Suspense fallback={null}>
        <OfficeSsoGateway />
      </Suspense>
    </AuthPage>
  );
}
