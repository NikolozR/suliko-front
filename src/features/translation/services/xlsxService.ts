import { API_BASE_URL } from "@/shared/constants/api";
import { reaccessToken, useAuthStore } from "@/features/auth";
import { sendForm } from "./prepareUploadService";
import { getResult } from "./jobService";

/** The API's limit for a spreadsheet upload. */
export const MAX_XLSX_BYTES = 20 * 1024 * 1024;

/** One page of balance for every this many characters of text. */
export const XLSX_CHARACTERS_PER_PAGE = 1800;

/**
 * An .xlsx chosen on the document screen goes to the Excel page, which translates it: the file and
 * the languages picked there are handed over here (a File cannot travel in a URL). Held in memory
 * for the one navigation; `takePendingXlsx` empties it.
 */
export interface PendingXlsx {
  file: File;
  /** 0: not chosen ("automatic detection"). */
  sourceLanguageId: number;
  targetLanguageId: number;
}

let pending: PendingXlsx | null = null;

export const handOverXlsx = (next: PendingXlsx): void => {
  pending = next;
};

export const takePendingXlsx = (): PendingXlsx | null => {
  const taken = pending;
  pending = null;
  return taken;
};

/**
 * A file name for the screen. Some systems save a Cyrillic or Georgian name as its UTF-8 bytes in
 * hex ("_D0_A0_D0_B0" for "Ра"); those runs are turned back into letters where they decode, and
 * left as they are where they do not.
 */
export const displayFileName = (name: string): string =>
  name.replace(/(?:_[0-9A-Fa-f]{2}){2,}/g, (run) => {
    try {
      return decodeURIComponent(run.replace(/_/g, "%"));
    } catch {
      return run;
    }
  });

/** A long name with its middle cut out ("Расшифровка…Kaz.xlsx"), so both the start and the ending show. */
export const shortFileName = (name: string, max = 40): string => {
  if (name.length <= max) return name;
  const keep = max - 1;
  const tail = Math.ceil(keep * 0.4);
  return `${name.slice(0, keep - tail)}…${name.slice(name.length - tail)}`;
};

export const isXlsxName = (name: string): boolean => /\.xlsx$/i.test(name);

/** What the API refuses with, in the words the page has for it. Nothing was charged for any of them. */
const REASONS = {
  NO_FILE: "unknown",
  TOO_LARGE: "tooLarge",
  UNSUPPORTED_FILE: "unsupportedFile",
  SOURCE_REQUIRED: "sourceRequired",
  SAME_LANGUAGE: "sameLanguage",
  UNSUPPORTED_LANGUAGE: "unsupportedLanguage",
  NOTHING_TO_TRANSLATE: "nothingToTranslate",
  PASSWORD: "password",
  ENCRYPTED: "password",
  MACROS: "unsupportedFile",
  UNAVAILABLE: "unavailable",
} as const;

export type XlsxRefusal = (typeof REASONS)[keyof typeof REASONS] | "insufficientBalance" | "unknown";

export class XlsxError extends Error {
  constructor(
    message: string,
    readonly reason: XlsxRefusal,
  ) {
    super(message);
    this.name = "XlsxError";
  }
}

export interface XlsxParams {
  file: File;
  /** 0 or missing: the API finds it from the text. */
  sourceLanguageId?: number;
  targetLanguageId: number;
  model: number;
  instructions?: string;
  onUploadProgress?: (fraction: number) => void;
}

function readRefusal(status: number, body: string): XlsxError {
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
  if (status === 404 || status === 405) return new XlsxError(message, "unavailable");
  if (status === 413) return new XlsxError(message, "tooLarge");
  if (code && code in REASONS) return new XlsxError(message, REASONS[code as keyof typeof REASONS]);
  if (status === 400 && !code && /balance|ბალანს/i.test(message)) return new XlsxError(message, "insufficientBalance");
  return new XlsxError(message, "unknown");
}

/** Pages of balance a spreadsheet costs, from the characters of its different texts. */
export const xlsxPages = (characters: number): number => Math.max(1, Math.ceil(characters / XLSX_CHARACTERS_PER_PAGE));

/** Starts the translation. The job is followed with `useJobStage` and fetched with `downloadXlsx`. */
export async function translateXlsx(params: XlsxParams): Promise<{ jobId: string; pageCount: number }> {
  const { token, refreshToken } = useAuthStore.getState();
  if (!token) throw new Error("No token found");

  const form = new FormData();
  form.append("File", params.file);
  if (params.sourceLanguageId) form.append("SourceLanguageId", String(params.sourceLanguageId));
  form.append("TargetLanguageId", String(params.targetLanguageId));
  form.append("Model", String(params.model));
  if (params.instructions?.trim()) form.append("Instructions", params.instructions.trim());

  const endpoint = `${API_BASE_URL}/Document/xlsx`;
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
  const started = JSON.parse(result.body) as { jobId?: string; pageCount?: number };
  if (!started.jobId) throw new XlsxError("", "unknown");
  return { jobId: started.jobId, pageCount: started.pageCount ?? 1 };
}

/** The translated workbook of a finished job. */
export async function downloadXlsx(jobId: string): Promise<Blob> {
  const result = await getResult(jobId);
  if (!(result instanceof Blob)) throw new Error("The translated file is not ready");
  return result;
}
