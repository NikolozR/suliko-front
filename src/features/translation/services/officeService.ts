import { API_BASE_URL } from "@/shared/constants/api";
import { reaccessToken, useAuthStore } from "@/features/auth";
import { sendForm } from "./prepareUploadService";
import { getResult } from "./jobService";

/**
 * Office files that are translated as the same file: an Excel workbook (/excel) and a PowerPoint deck
 * (/powerpoint). The API reads the texts, translates them and puts them back (Document/xlsx,
 * Document/pptx); both are jobs followed like any other translation.
 */
export type OfficeKind = "xlsx" | "pptx";

export const OFFICE_FORMATS = {
  xlsx: {
    endpoint: "/Document/xlsx",
    route: "/excel",
    extension: ".xlsx",
    accept: ".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  },
  pptx: {
    endpoint: "/Document/pptx",
    route: "/powerpoint",
    extension: ".pptx",
    accept: ".pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation",
  },
} as const satisfies Record<OfficeKind, { endpoint: string; route: string; extension: string; accept: string }>;

/** The API's limit for an upload. */
export const MAX_OFFICE_BYTES = 20 * 1024 * 1024;

/** One page of balance for every this many characters of text. */
export const OFFICE_CHARACTERS_PER_PAGE = 1800;

/** The Office format a file name is, or null when it is neither. */
export const officeKindOf = (name: string): OfficeKind | null =>
  /\.xlsx$/i.test(name) ? "xlsx" : /\.pptx$/i.test(name) ? "pptx" : null;

/**
 * An .xlsx or .pptx chosen on the document screen goes to its own page, which translates it: the file
 * and the languages picked there are handed over here (a File cannot travel in a URL). Held in memory
 * for the one navigation; `takePendingOffice` empties it.
 */
export interface PendingOffice {
  kind: OfficeKind;
  file: File;
  /** 0: not chosen ("automatic detection"). */
  sourceLanguageId: number;
  targetLanguageId: number;
}

let pending: PendingOffice | null = null;

export const handOverOffice = (next: PendingOffice): void => {
  pending = next;
};

/** The file handed over for this page's format; one for the other format is left alone. */
export const takePendingOffice = (kind: OfficeKind): PendingOffice | null => {
  if (pending?.kind !== kind) return null;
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

/** What the API refuses with, in the words the page has for it. Nothing was charged for any of them. */
const REASONS = {
  NO_FILE: "empty",
  EMPTY: "empty",
  TOO_LARGE: "tooLarge",
  UNSUPPORTED_FILE: "unsupportedFile",
  SOURCE_REQUIRED: "sourceRequired",
  SAME_LANGUAGE: "sameLanguage",
  UNSUPPORTED_LANGUAGE: "unsupportedLanguage",
  NOTHING_TO_TRANSLATE: "nothingToTranslate",
  PASSWORD: "password",
  ENCRYPTED: "password",
  MACROS: "unsupportedFile",
  // The micro service's own codes, which the API passes on in capitals.
  PASSWORD_PROTECTED: "password",
  MACRO_ENABLED: "unsupportedFile",
  NOT_XLSX: "unsupportedFile",
  NOT_PPTX: "unsupportedFile",
  TOO_MANY_STRINGS: "tooLarge",
  UNAVAILABLE: "unavailable",
} as const;

export type OfficeRefusal = (typeof REASONS)[keyof typeof REASONS] | "insufficientBalance" | "unknown";

export class OfficeError extends Error {
  constructor(
    message: string,
    readonly reason: OfficeRefusal,
  ) {
    super(message);
    this.name = "OfficeError";
  }
}

export interface OfficeParams {
  file: File;
  /** 0 or missing: the API finds it from the text. */
  sourceLanguageId?: number;
  targetLanguageId: number;
  model: number;
  instructions?: string;
  onUploadProgress?: (fraction: number) => void;
}

function readRefusal(status: number, body: string): OfficeError {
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
  if (status === 404 || status === 405) return new OfficeError(message, "unavailable");
  if (status === 413) return new OfficeError(message, "tooLarge");
  if (code && code in REASONS) return new OfficeError(message, REASONS[code as keyof typeof REASONS]);
  if (status === 400 && !code && /balance|ბალანს/i.test(message)) return new OfficeError(message, "insufficientBalance");
  return new OfficeError(message, "unknown");
}

/** Starts the translation. The job is followed with `useJobStage` and fetched with `downloadOffice`. */
export async function translateOffice(kind: OfficeKind, params: OfficeParams): Promise<{ jobId: string; pageCount: number }> {
  const { token, refreshToken } = useAuthStore.getState();
  if (!token) throw new Error("No token found");

  const form = new FormData();
  form.append("File", params.file);
  if (params.sourceLanguageId) form.append("SourceLanguageId", String(params.sourceLanguageId));
  form.append("TargetLanguageId", String(params.targetLanguageId));
  form.append("Model", String(params.model));
  if (params.instructions?.trim()) form.append("Instructions", params.instructions.trim());

  const endpoint = `${API_BASE_URL}${OFFICE_FORMATS[kind].endpoint}`;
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
  if (!started.jobId) throw new OfficeError("", "unknown");
  return { jobId: started.jobId, pageCount: started.pageCount ?? 1 };
}

/** The translated file of a finished job. */
export async function downloadOffice(jobId: string): Promise<Blob> {
  const result = await getResult(jobId);
  if (!(result instanceof Blob)) throw new Error("The translated file is not ready");
  return result;
}
