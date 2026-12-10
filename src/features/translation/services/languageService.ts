import { API_BASE_URL } from "@/shared/constants/api";
import { useAuthStore } from "@/features/auth/store/authStore";
import { reaccessToken } from "@/features/auth/services/authorizationService";


export interface Language {
  id: number;
  name: string;
  nameGeo: string;
}

async function fetchLanguages(): Promise<Language[]> {
  const endpoint = "/Language";
  const { refreshToken, token } = useAuthStore.getState();
  const headers = new Headers();

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  } else {
    throw new Error("No token found");
  }

  let response = await fetch(`${API_BASE_URL}${endpoint}`, {
    headers,
  });

  if (response.status === 401 && token && refreshToken) {
    try {
      const newTokens = await reaccessToken(refreshToken) as { token: string; refreshToken: string };
      const { setToken, setRefreshToken } = useAuthStore.getState();
      setToken(newTokens.token);
      setRefreshToken(newTokens.refreshToken);
      headers.set("Authorization", `Bearer ${newTokens.token}`);
      response = await fetch(`${API_BASE_URL}${endpoint}`, {
        headers,
      });
    } catch (error) {
      useAuthStore.getState().reset();
      throw new Error("Failed to refresh token " + error);
    }
  }


  if (response.status !== 200) {
    const errorData = await response.json();
    throw new Error(errorData.message || "Translation failed");
  } else {
    const data = await response.json();
    return data;
  }
}


const CACHE_KEY = "suliko:languages:v1";
const CACHE_TTL_MS = 60 * 60 * 1000;

let memory: Language[] | null = null;
let inFlight: Promise<Language[]> | null = null;

function readStored(): Language[] | null {
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const { at, data } = JSON.parse(raw) as { at: number; data: Language[] };
    return Date.now() - at < CACHE_TTL_MS && Array.isArray(data) && data.length > 0 ? data : null;
  } catch {
    return null;
  }
}

/**
 * The language list. Every language dropdown asks for it each time a screen
 * mounts, and it hardly ever changes, so it is fetched once per tab (and once
 * an hour): later callers share the answer already in memory or storage, or the
 * request already on its way, instead of each going to the server.
 */
export function getAllLanguages(): Promise<Language[]> {
  if (memory) return Promise.resolve(memory);
  const stored = typeof window !== "undefined" ? readStored() : null;
  if (stored) {
    memory = stored;
    return Promise.resolve(stored);
  }
  if (!inFlight) {
    inFlight = fetchLanguages()
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          memory = data;
          try {
            sessionStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), data }));
          } catch {
            /* storage full or blocked: the in-memory copy still serves this tab */
          }
        }
        return data;
      })
      .finally(() => {
        inFlight = null;
      });
  }
  return inFlight;
}
