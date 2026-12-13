"use client";
import { useSidebarStore } from "@/shared/store/sidebarStore";
import { useAuthStore } from "@/features/auth/store/authStore";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { isAdminPath } from "@/shared/nav/admin-path";
import WelcomeModal from "./WelcomeModal";

interface ResponsiveMainContentProps {
  children: React.ReactNode;
}

export default function ResponsiveMainContent({ children }: ResponsiveMainContentProps) {
  const { isCollapsed } = useSidebarStore();
  const { showWelcomeModal, setShowWelcomeModal } = useAuthStore();
  const [isMounted, setIsMounted] = useState(false);
  // The admin console has its own sections: no workspace sidebar beside it.
  const admin = isAdminPath(usePathname());

  useEffect(() => {
    setIsMounted(true);
  }, []);

  useEffect(() => {
    if (!isMounted) return;
    
    // Set CSS custom properties based on sidebar state
    const root = document.documentElement;
    const isMobile = window.innerWidth < 768;
    if (isMobile || admin) {
      root.style.setProperty('--sidebar-width', '0');
      root.style.setProperty('--sidebar-width-md', '0');
      root.style.setProperty('--sidebar-width-lg', '0');
    } else if (isCollapsed) {
      root.style.setProperty('--sidebar-width', '4rem'); // w-16
      root.style.setProperty('--sidebar-width-md', '4rem');
      root.style.setProperty('--sidebar-width-lg', '4rem');
    } else {
      root.style.setProperty('--sidebar-width', '14rem'); // w-56
      root.style.setProperty('--sidebar-width-md', '14rem');
      root.style.setProperty('--sidebar-width-lg', '16rem'); // lg:w-64
    }
  }, [isCollapsed, isMounted, admin]);

  if (!isMounted) {
    // Before hydration: the width comes from the --sidebar-width variables, which
    // the (main) layout's inline script has already set from the saved setting.
    return (
      <main id="main-content" className="sidebar-content pt-14 pb-20 md:pb-0">
        {children}
      </main>
    );
  }

  return (
    <>
      <main id="main-content" className="sidebar-content pt-14 pb-20 md:pb-0">
        {children}
      </main>
      <WelcomeModal 
        isOpen={showWelcomeModal}
        onClose={() => setShowWelcomeModal(false)}
      />
    </>
  );
} 