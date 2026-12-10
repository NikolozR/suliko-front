import { call as rawCall, upload as rawUpload } from "@/lib/site-content-client";
import type { PrepareUploadResponse } from "@/features/translation/types/types.Translation";
import type { MyTemplate, TemplatePayload, UploadedTemplateFile } from "./types";

const BASE = "/my-templates";

// Signed out before any request is made: the same "401" as when the API refuses.
const signedOut = (e: unknown): never => {
  throw e instanceof Error && /not signed in/i.test(e.message) ? new Error("401 Unauthorized") : e;
};
const call = (path: string, init?: RequestInit) => rawCall(path, init).catch(signedOut);
const upload = (path: string, file: File) => rawUpload(path, file).catch(signedOut);

/** Carries "401" so screens can tell a signed-out person from a failure (see isSignedOutError). */
async function expectOk<T>(res: Response, fallback: string): Promise<T> {
  if (res.ok) return (await res.json()) as T;
  if (res.status === 401) throw new Error("401 Unauthorized");
  const data = await res.json().catch(() => null);
  throw new Error((data && (data.error || data.message || data.title)) || fallback);
}

const qs = (documentType?: string) =>
  documentType ? `?document_type=${encodeURIComponent(documentType)}` : "";

const id = (value: string) => encodeURIComponent(value);

/** The person's own templates. */
export async function listMyTemplates(documentType?: string): Promise<MyTemplate[]> {
  return expectOk(await call(`${BASE}${qs(documentType)}`), "Could not load templates");
}

/** For a picker: the person's own first, then the shared active ones (`is_private` tells them apart). */
export async function listAvailableTemplates(documentType?: string): Promise<MyTemplate[]> {
  return expectOk(await call(`${BASE}/available${qs(documentType)}`), "Could not load templates");
}

export async function getMyTemplate(templateId: string): Promise<MyTemplate> {
  return expectOk(await call(`${BASE}/${id(templateId)}`), "Could not load the template");
}

export async function uploadTemplateDocx(file: File): Promise<UploadedTemplateFile> {
  return expectOk(await upload(`${BASE}/upload`, file), "Upload failed");
}

export async function createMyTemplate(payload: TemplatePayload): Promise<MyTemplate> {
  return expectOk(
    await call(BASE, { method: "POST", body: JSON.stringify(payload) }),
    "Could not create the template",
  );
}

export async function updateMyTemplate(templateId: string, payload: TemplatePayload): Promise<MyTemplate> {
  return expectOk(
    await call(`${BASE}/${id(templateId)}`, { method: "PUT", body: JSON.stringify(payload) }),
    "Could not save the template",
  );
}

export async function deleteMyTemplate(templateId: string): Promise<void> {
  await expectOk(await call(`${BASE}/${id(templateId)}`, { method: "DELETE" }), "Could not delete the template");
}

/** "Customize": a copy of a shared or own template, named "<name> (copy)". */
export async function copyTemplate(templateId: string): Promise<MyTemplate> {
  return expectOk(await call(`${BASE}/${id(templateId)}/copy`, { method: "POST" }), "Could not copy the template");
}

async function responseToFile(res: Response, fallbackName: string, failure: string): Promise<File> {
  if (!res.ok) {
    if (res.status === 401) throw new Error("401 Unauthorized");
    const data = await res.json().catch(() => null);
    throw new Error((data && (data.error || data.message)) || failure);
  }
  const disposition = res.headers.get("Content-Disposition") ?? "";
  const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition);
  const filename = match ? decodeURIComponent(match[1]) : fallbackName;
  const blob = await res.blob();
  return new File([blob], filename, { type: blob.type });
}

function saveFile(file: File): void {
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** The template's Word file. */
export async function downloadTemplateFile(template: Pick<MyTemplate, "id" | "name">): Promise<void> {
  saveFile(await responseToFile(await call(`${BASE}/${id(template.id)}/file`), `${template.name}.docx`, "Could not download the file"));
}

const generateRequest = (template: Pick<MyTemplate, "id">, fields: Record<string, string>, action: string) =>
  call(`${BASE}/${id(template.id)}/${action}`, { method: "POST", body: JSON.stringify({ fields }) });

/** Fills the template in (free, no OCR): the .docx, not yet saved anywhere. */
export async function generateTemplateFile(
  template: Pick<MyTemplate, "id" | "name">,
  fields: Record<string, string>,
): Promise<File> {
  return responseToFile(await generateRequest(template, fields, "generate"), `${template.name}.docx`, "Could not create the document");
}

/** Fills the template in and downloads the .docx. */
export async function generateFromTemplate(
  template: Pick<MyTemplate, "id" | "name">,
  fields: Record<string, string>,
): Promise<void> {
  saveFile(await generateTemplateFile(template, fields));
}

/** Raised when the filled document could not be made ready for translation (502: the conversion or upload failed). */
export class PrepareTranslationError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "PrepareTranslationError";
  }
}

/**
 * Fills the template in, makes a PDF of it, counts its pages and stores it for translation.
 * Answers like /Document/prepare-upload, and charges nothing: the pages are reserved
 * only by translate-with-uri.
 */
export async function prepareTemplateTranslation(
  template: Pick<MyTemplate, "id">,
  fields: Record<string, string>,
): Promise<PrepareUploadResponse> {
  const res = await generateRequest(template, fields, "prepare-translation");
  if (res.status === 401) throw new Error("401 Unauthorized");
  const data = (await res.json().catch(() => null)) as (Partial<PrepareUploadResponse> & { error?: string }) | null;
  if (!res.ok || !data?.success || !data.fileUri) {
    throw new PrepareTranslationError(
      data?.errorMessage || data?.error || "The document could not be prepared for translation.",
      res.status,
    );
  }
  return data as PrepareUploadResponse;
}
