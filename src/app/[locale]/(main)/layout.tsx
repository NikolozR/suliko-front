import { getLocale } from "next-intl/server";
import { headers } from "next/headers";

import { OfficePresenceProvider } from "@/features/onboarding/components/FirstRunCard";
import NpsPrompt from "@/features/nps/components/NpsPrompt";
import OfficeSessionStarter from "@/features/sulikoOffice/components/OfficeSessionStarter";
import MobileBottomNav from "@/shared/components/MobileBottomNav";
import ResponsiveMainContent from "@/shared/components/ResponsiveMainContent";
import ShortcutsDialog from "@/shared/components/ShortcutsDialog";
import Sidebar from "@/shared/components/Sidebar";
import ShellRefresh from "@/shared/components/shell/ShellRefresh";
import Topbar from "@/shared/components/shell/Topbar";
import { loadShell } from "@/shared/nav/shell";
import { SIDEBAR_WIDTH_SCRIPT } from "@/shared/nav/sidebar-width";
import { isOfficeScreen } from "@/shared/nav/workspace-path";
import { ShortcutsProvider } from "@/shared/shortcuts/ShortcutsProvider";
import { Toaster } from "@office/shared/components/ui/sonner";

/**
 * The one shell: the top bar, the sidebar and the phone bar around Translate's
 * screens and Office's ((office)/layout.tsx). It stays in place while people
 * move between them.
 */
export default async function MainLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // On a page loaded on an Office screen (office-zone.ts): scripts run only with
  // its nonce, and the address says that it is one.
  const requestHeaders = await headers();
  const nonce = requestHeaders.get("x-nonce") ?? undefined;
  const onOffice = isOfficeScreen((requestHeaders.get("x-pathname") ?? "").split("?")[0]);
  const { userProfile, office, modules, tier } = await loadShell(await getLocale(), { onOffice });

  return (
    <ShortcutsProvider>
      <OfficePresenceProvider hasOffice={Boolean(office)}>
      <div className="relative">
        <ShellRefresh serverSignedIn={Boolean(userProfile)} />
        {/* The sidebar's width, from the saved setting, before the page is drawn:
            otherwise the content is drawn under the sidebar and slides right on
            every page load (useSidebarWidth keeps it in sync afterwards). */}
        <script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: SIDEBAR_WIDTH_SCRIPT }} />
        <Topbar initiallySignedIn={Boolean(userProfile)} office={office} />
        <Sidebar
          initialUserProfile={userProfile}
          modules={modules}
          hasOffice={Boolean(office)}
          usage={office?.usage}
          currentTier={tier}
        />
        <ResponsiveMainContent>
          {children}
        </ResponsiveMainContent>
        <MobileBottomNav office={office} modules={modules} currentTier={tier} />
      </div>
      </OfficePresenceProvider>
      <OfficeSessionStarter hasOffice={Boolean(office)} />
      <ShortcutsDialog />
      <NpsPrompt />
      {/* Office's toasts (its screens, and the organisation switcher in the bar). */}
      <Toaster richColors closeButton position="top-center" />
    </ShortcutsProvider>
  );
}
