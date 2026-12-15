import { fetchWithAuth } from "./chatService";

export type SentencePairsError = "no_original" | "not_found" | "rate_limited" | "failed";

export class SentencePairsFailure extends Error {
  constructor(public readonly code: SentencePairsError) {
    super(code);
  }
}

/**
 * For each sentence of the translation, the passage of the original it translates (empty where
 * none was found), in the same order. Free; the API allows a person about twenty a quarter hour.
 */
export async function findOriginals(chatId: string, sentences: string[], signal?: AbortSignal): Promise<string[]> {
  const response = await fetchWithAuth(`/document-translation/chat/${encodeURIComponent(chatId)}/sentence-pairs`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sentences }),
    signal,
  });
  if (response.status === 429) throw new SentencePairsFailure("rate_limited");
  const data = (await response.json().catch(() => null)) as { success?: boolean; code?: string; originals?: string[] } | null;
  if (!response.ok || !data?.success || !Array.isArray(data.originals)) {
    const code = data?.code === "no_original" || data?.code === "not_found" ? data.code : "failed";
    throw new SentencePairsFailure(code);
  }
  return sentences.map((_, i) => data.originals?.[i] ?? "");
}
