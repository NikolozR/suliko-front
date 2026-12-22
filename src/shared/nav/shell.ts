import "server-only";

import { cookies } from "next/headers";

import { getUserProfile } from "@/features/auth/services/userService";
import type { UserProfile } from "@/features/auth/types/types.User";
import { accountTier, type Tier } from "@/shared/entitlements";

import { officeContext, tierNav, type OfficeContext, type OfficeNavEntry } from "./officeNav";

/** What the one shell (sidebar, top bar, phone bar) is drawn from, on every screen. Serialisable. */
export interface ShellData {
  userProfile: UserProfile | null;
  office: OfficeContext | null;
  /** The sidebar's Office modules, locked ones included; null when there is nothing to show. */
  modules: OfficeNavEntry[] | null;
  tier: Tier;
}

/** The person's suliko.ge profile, read with the token cookie. Null when signed out or on any failure. */
async function readProfile(): Promise<UserProfile | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;
  if (!token) return null;
  try {
    const { useAuthStore } = await import("@/features/auth/store/authStore");
    const originalState = useAuthStore.getState();
    useAuthStore.setState({
      ...originalState,
      token,
      refreshToken: cookieStore.get("refreshToken")?.value || null,
    });
    const profile = await getUserProfile();
    useAuthStore.setState(originalState);
    return profile;
  } catch (error) {
    console.error("Failed to fetch user profile:", error);
    return null;
  }
}

/**
 * Both halves' layouts call this, so the shell cannot differ between them.
 *
 * `onOffice` is for Office's own screens, whose layout has already required an
 * Office session: the session counts there even when the suliko.ge profile
 * cannot be read. On Translate's screens Office shows only beside a profile.
 */
export async function loadShell(locale: string, { onOffice = false } = {}): Promise<ShellData> {
  const userProfile = await readProfile();
  const office = userProfile || onOffice ? await officeContext(locale, userProfile?.tier) : null;
  const tier = accountTier({ sulikoTier: userProfile?.tier, officePlan: office?.plan });
  return {
    userProfile,
    office,
    // No Office session: the modules by the person's tier.
    modules: office?.nav ?? (userProfile ? await tierNav(locale, tier) : null),
    tier,
  };
}
