import { fetchWithAuth } from "@/features/adminPayments/services/adminPaymentsService";
import { API_BASE_URL } from "@/shared/constants/api";
import { useAuthStore } from "@/features/auth/store/authStore";
import { DEFAULT_TIER, TIERS, type Tier } from "@/shared/entitlements";

/** One suliko.ge account and the tier it is on. */
export interface TierUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  tier: Tier;
  /** False when the API did not report a tier for this user (it is shown as the default). */
  tierKnown: boolean;
}

interface RawUser {
  id: string;
  userName?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  phoneNUmber?: string;
  phoneNumber?: string;
  isInternal?: boolean;
  /** Backend to add: GET /User includes `tier`. */
  tier?: string | null;
}

const isTier = (value: unknown): value is Tier => TIERS.includes(value as Tier);

/** Everyone, with their tier. Needs `tier` on GET /User (see the backend list in the PR notes). */
export async function listUserTiers(): Promise<TierUser[]> {
  const response = await fetchWithAuth("/User");
  if (!response.ok) throw new Error(`Failed to load users (${response.status})`);
  const data = await response.json();
  const rows = (Array.isArray(data) ? data : (data?.items ?? [])) as RawUser[];
  return rows.map((u) => ({
    id: u.id,
    name: [u.firstName, u.lastName].filter(Boolean).join(" ") || u.userName || "",
    email: u.email ?? "",
    phone: u.phoneNUmber ?? u.phoneNumber ?? "",
    tier: isTier(u.tier) ? u.tier : DEFAULT_TIER,
    tierKnown: isTier(u.tier),
  }));
}

/**
 * Sets a user's tier by hand (payments through the bank are not live yet).
 * Backend to add: PUT /User/{id}/tier with { tier }, admin only.
 */
export async function setUserTier(userId: string, tier: Tier): Promise<void> {
  const { token } = useAuthStore.getState();
  if (!token) throw new Error("No token found");
  const response = await fetch(`${API_BASE_URL}/User/${encodeURIComponent(userId)}/tier`, {
    method: "PUT",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ tier }),
  });
  if (!response.ok) {
    throw new Error(
      response.status === 404 || response.status === 405
        ? "The server cannot change tiers yet."
        : `Could not change the tier (${response.status}).`,
    );
  }
}
