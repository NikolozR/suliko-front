import { fetchWithAuth } from "@/features/chatHistory/services/chatService";

export interface LibraryItem {
  id: string;
  targetLanguageId: number;
  kind: "Sentence" | "Term";
  /** "team": from the shared library of the person's team. */
  scope: "personal" | "team";
  /** One's own entry, or any entry of a team one owns. */
  canDelete: boolean;
  original: string;
  translation: string;
  updatedAt: string;
}

async function read<T>(response: Response, fallback: string): Promise<T> {
  if (response.status === 401) throw new Error("401 Unauthorized");
  const data = (await response.json().catch(() => null)) as (T & { success?: boolean; code?: string }) | null;
  if (!response.ok || !data?.success) throw new Error(data?.code ?? fallback);
  return data;
}

/** The person's saved translations, newest first; for one language when given. */
export async function listLibrary(targetLanguageId?: number): Promise<LibraryItem[]> {
  const query = targetLanguageId ? `?targetLanguageId=${targetLanguageId}` : "";
  const data = await read<{ items: LibraryItem[] }>(await fetchWithAuth(`/library${query}`), "failed");
  return data.items;
}

/** Saves a pair; the same original in the same language is updated. */
export async function saveToLibrary(targetLanguageId: number, original: string, translation: string, scope: "personal" | "team" = "personal"): Promise<LibraryItem> {
  const data = await read<{ item: LibraryItem }>(
    await fetchWithAuth("/library", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ targetLanguageId, original, translation, scope }),
    }),
    "failed",
  );
  return data.item;
}

export async function deleteFromLibrary(id: string): Promise<void> {
  await read<unknown>(await fetchWithAuth(`/library/${encodeURIComponent(id)}`, { method: "DELETE" }), "failed");
}

export interface ImportResult {
  added: number;
  updated: number;
  skipped: number;
}

/** An imported glossary: up to 1000 pairs a time, for one language. */
export async function importToLibrary(targetLanguageId: number, items: { original: string; translation: string }[], scope: "personal" | "team" = "personal"): Promise<ImportResult> {
  return read<ImportResult>(
    await fetchWithAuth("/library/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ targetLanguageId, items, scope }),
    }),
    "failed",
  );
}

export const IMPORT_BATCH = 1000;
