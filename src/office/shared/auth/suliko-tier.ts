import "server-only";

import { cookies } from "next/headers";
import { cache } from "react";

import { secondsLeft } from "@/features/auth/lib/webSession";
import { API_BASE_URL } from "@/shared/constants/api";
import { getUserID } from "@/shared/lib/utils";

const TIMEOUT_MS = 8_000;

/**
 * The tier on the signed-in person's suliko.ge account, from suliko.ge itself:
 * the access token is sent along, so a made-up one reads as signed out.
 *
 * Office's own answer does not carry it. See `personalWorkspaceTier` for what
 * each outcome means.
 */
export const readSulikoTier = cache(
  async (): Promise<{ sulikoTier: string | null } | "signedOut" | "unavailable"> => {
    const token = (await cookies()).get("token")?.value;
    if (!token || (secondsLeft(token) ?? 0) <= 0) return "signedOut";
    try {
      const id = getUserID(token);
      if (!id) return "signedOut";
      const response = await fetch(`${API_BASE_URL}/User/${encodeURIComponent(id)}`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if ([401, 403, 404].includes(response.status)) return "signedOut";
      if (!response.ok) return "unavailable";
      const profile = (await response.json()) as { tier?: string | null };
      return { sulikoTier: profile.tier ?? null };
    } catch (error) {
      console.error("[auth] could not read the suliko.ge tier", error);
      return "unavailable";
    }
  },
);
