import { create } from "zustand";

import { readCollapsed, saveCollapsed } from "@/shared/nav/sidebar-width";

interface SidebarState {
  isCollapsed: boolean;
  /** The person folded or unfolded it: kept in this browser (shared/nav/sidebar-width.ts). */
  setIsCollapsed: (isCollapsed: boolean) => void;
  /** On a phone the sidebar is a drawer over the page; this is whether it is open. Not kept. */
  mobileOpen: boolean;
  setMobileOpen: (open: boolean) => void;
}

export const useSidebarStore = create<SidebarState>()((set) => ({
  // The server cannot know: it draws the full panel, clipped to the width the
  // inline script has set, and the browser's first effect folds it.
  isCollapsed: typeof window === "undefined" ? false : readCollapsed(),
  setIsCollapsed: (isCollapsed) => {
    saveCollapsed(isCollapsed);
    set({ isCollapsed });
  },
  mobileOpen: false,
  setMobileOpen: (mobileOpen) => set({ mobileOpen }),
}));
