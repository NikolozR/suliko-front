"use client";
import { useSidebarWidth } from "@/shared/hooks/useSidebarWidth";
import { useAuthStore } from "@/features/auth/store/authStore";
import { useEffect, useState } from "react";
import WelcomeModal from "./WelcomeModal";

interface ResponsiveMainContentProps {
  children: React.ReactNode;
}

export default function ResponsiveMainContent({ children }: ResponsiveMainContentProps) {
  useSidebarWidth();
  const { showWelcomeModal, setShowWelcomeModal } = useAuthStore();
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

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