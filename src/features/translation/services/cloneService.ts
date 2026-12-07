import { API_BASE_URL } from "@/shared/constants/api";
import { reaccessToken, useAuthStore } from "@/features/auth";
import type { DocumentTranslationResponse, NameTranslationItem } from "../types/types.Translation";
import { sendForm } from "./prepareUploadService";

/** API `DocumentFormat.PdfClone`: the customer's own PDF with the text in the other language. */
export const CLONE_FORMAT = 7;

/**
 * A PDF has a design to keep, and so has a scan or a photo of a page: the server makes a picture a
 * PDF and reads its text with OCR. Word files have the formatted document for that.
 */
export const canClone = (file: File | null | undefined): boolean => !!file && /\.(pdf|jpe?g|png|tiff?|webp)$/i.test(file.name);

/** Refusals the document screen has its own words for. Nothing was charged for any of them. */
const REASONS = {
  NO_TEXT_LAYER: "noTextLayer",
  UNREADABLE_TEXT: "noTextLayer",
  PASSWORD: "password",
  UNREADABLE: "unreadable",
  UNSUPPORTED_SCRIPT: "unsupportedScript",
  UNAVAILABLE: "unavailable",
  SAME_LANGUAGE: "sameLanguage",
} as const;

export type CloneRefusal = (typeof REASONS)[keyof typeof REASONS] | "insufficientBalance" | "unknown";

export class CloneError extends Error {
  constructor(
    message: string,
    readonly reason: CloneRefusal,
  ) {
    super(message);
    this.name = "CloneError";
  }
}

export interface CloneParams {
  file: File;
  targetLanguageId: number;
  sourceLanguageId?: number;
  model: number;
  instructions?: string;
  nameTranslations?: NameTranslationItem[];
  /** "Try anyway" after a scan could not be read: words the OCR is unsure of are kept. */
  lenient?: boolean;
  onUploadProgress?: (fraction: number) => void;
}

function readRefusal(status: number, body: string): CloneError {
  let code: string | undefined;
  let message = body.trim();
  try {
    const parsed = JSON.parse(body);
    if (typeof parsed === "string") message = parsed;
    else {
      code = parsed?.code;
      message = parsed?.message ?? "";
    }
  } catch {
    // Not JSON: the text is the message (a low balance is told this way).
  }
  // An API older than this page has no such endpoint.
  if (status === 404 || status === 405) return new CloneError(message, "unavailable");
  if (code && code in REASONS) return new CloneError(message, REASONS[code as keyof typeof REASONS]);
  if (status === 400 && !code && /balance|ბალანს/i.test(message)) return new CloneError(message, "insufficientBalance");
  return new CloneError(message, "unknown");
}

/**
 * Starts a translation into the document's own design. The file itself goes up, again: what the
 * quote was measured from sits with the AI model, which does not hand it back.
 */
export async function cloneDocument(params: CloneParams): Promise<DocumentTranslationResponse> {
  const { token, refreshToken } = useAuthStore.getState();
  if (!token) throw new Error("No token found");

  const form = new FormData();
  form.append("File", params.file);
  form.append("TargetLanguageId", String(params.targetLanguageId));
  form.append("Model", String(params.model));
  if (params.sourceLanguageId) form.append("SourceLanguageId", String(params.sourceLanguageId));
  if (params.instructions) form.append("Instructions", params.instructions);
  if (params.nameTranslations?.length) form.append("NameTranslations", JSON.stringify(params.nameTranslations));
  if (params.lenient) form.append("Lenient", "true");

  const endpoint = `${API_BASE_URL}/Document/clone`;
  const options = { onProgress: params.onUploadProgress };
  let result = await sendForm(endpoint, form, token, options);

  if (result.status === 401 && refreshToken) {
    try {
      const next = (await reaccessToken(refreshToken)) as { token: string; refreshToken: string };
      const { setToken, setRefreshToken } = useAuthStore.getState();
      setToken(next.token);
      setRefreshToken(next.refreshToken);
      result = await sendForm(endpoint, form, next.token, options);
    } catch {
      useAuthStore.getState().reset();
      throw new Error("Token refresh failed");
    }
  }

  if (result.status < 200 || result.status >= 300) throw readRefusal(result.status, result.body);
  return JSON.parse(result.body) as DocumentTranslationResponse;
}
