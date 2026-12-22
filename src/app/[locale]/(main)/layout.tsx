import Sidebar from "@/shared/components/Sidebar";
import Topbar from "@/shared/components/shell/Topbar";
import MobileBottomNav from "@/shared/components/MobileBottomNav";
import ResponsiveMainContent from "@/shared/components/ResponsiveMainContent";
import { OfficePresenceProvider } from "@/features/onboarding/components/FirstRunCard";
import { loadShell } from "@/shared/nav/shell";
import { SIDEBAR_WIDTH_SCRIPT } from "@/shared/nav/sidebar-width";
import ShellRefresh from "@/shared/components/shell/ShellRefresh";
import { ZoneGuard } from "@office/shared/components/zone-guard";
import { enabledLocalModules } from "@office/i18n/office-path";
import { getLocale } from "next-intl/server";
import OfficeSessionStarter from "@/features/sulikoOffice/components/OfficeSessionStarter";
import ShortcutsDialog from "@/shared/components/ShortcutsDialog";
import { ShortcutsProvider } from "@/shared/shortcuts/ShortcutsProvider";
import NpsPrompt from "@/features/nps/components/NpsPrompt";

export default async function MainLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { userProfile, office, modules, tier } = await loadShell(await getLocale());
  // Office's modules this app serves (office-zone.ts). A navigation from here
  // to any other /app page is a page load: the Office deployment answers it.
  const localOffice = enabledLocalModules();

  return (
    <ShortcutsProvider>
      <OfficePresenceProvider hasOffice={Boolean(office)}>
      <div className="relative">
        <ShellRefresh serverSignedIn={Boolean(userProfile)} />
        <ZoneGuard owns={{ only: localOffice }} />
        {/* Which Office modules have clean addresses here (office/i18n/navigation.ts), before anything renders. */}
        <script dangerouslySetInnerHTML={{ __html: `window.__sulikoLocal=${JSON.stringify(localOffice)}` }} />
        {/* The sidebar's width, from the saved setting, before the page is drawn:
            otherwise the content is drawn under the sidebar and slides right on
            every page load (useSidebarWidth keeps it in sync afterwards). */}
        <script dangerouslySetInnerHTML={{ __html: SIDEBAR_WIDTH_SCRIPT }} />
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
    </ShortcutsProvider>
  );
} 