import { fetchWithAuth } from "@/features/adminPayments/services/adminPaymentsService";
import { API_BASE_URL } from "@/shared/constants/api";
import { useAuthStore } from "@/features/auth/store/authStore";
import { DEFAULT_TIER, tierFromApi, tierToApi, type Tier } from "@/shared/entitlements";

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
  /** payg, starter20, starter50, freelancer or bureau. */
  tier?: string | null;
}

/** Everyone, with their tier (GET /User carries it). */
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
    tier: tierFromApi(u.tier) ?? DEFAULT_TIER,
    tierKnown: tierFromApi(u.tier) !== null,
  }));
}

/**
 * Sets a user's tier by hand (payments through the bank are not live yet).
 * PUT /User/{id}/tier with { tier }, admin only; the API spells Free "payg".
 */
export async function setUserTier(userId: string, tier: Tier): Promise<void> {
  const { token } = useAuthStore.getState();
  if (!token) throw new Error("No token found");
  const response = await fetch(`${API_BASE_URL}/User/${encodeURIComponent(userId)}/tier`, {
    method: "PUT",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ tier: tierToApi(tier) }),
  });
  if (!response.ok) {
    throw new Error(
      response.status === 404
        ? "Person not found."
        : response.status === 403 || response.status === 401
          ? "Only an administrator can change a tier."
          : `Could not change the tier (${response.status}).`,
    );
  }
}
