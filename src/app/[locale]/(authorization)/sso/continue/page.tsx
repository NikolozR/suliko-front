import { Suspense } from "react";
import type { Metadata } from "next";

import { AuthPage } from "@/shared/auth-ui/components";
import OfficeSsoGateway from "@/features/sulikoOffice/components/OfficeSsoGateway";

export const metadata: Metadata = {
  title: "Suliko",
  robots: { index: false, follow: false },
};

/** The invisible handoff from a signed-in Suliko to its business screens. See OfficeSsoGateway. */
export default function OfficeSsoPage() {
  return (
    <AuthPage>
      <Suspense fallback={null}>
        <OfficeSsoGateway />
      </Suspense>
    </AuthPage>
  );
}
