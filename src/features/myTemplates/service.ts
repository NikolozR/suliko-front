import { call as rawCall, upload as rawUpload } from "@/lib/site-content-client";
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

async function saveBlob(res: Response, fallbackName: string, failure: string): Promise<void> {
  if (!res.ok) {
    if (res.status === 401) throw new Error("401 Unauthorized");
    const data = await res.json().catch(() => null);
    throw new Error((data && (data.error || data.message)) || failure);
  }
  const disposition = res.headers.get("Content-Disposition") ?? "";
  const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition);
  const filename = match ? decodeURIComponent(match[1]) : fallbackName;

  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** The template's Word file. */
export async function downloadTemplateFile(template: Pick<MyTemplate, "id" | "name">): Promise<void> {
  await saveBlob(await call(`${BASE}/${id(template.id)}/file`), `${template.name}.docx`, "Could not download the file");
}

/** Fills the template in (free, no OCR) and downloads the .docx. */
export async function generateFromTemplate(
  template: Pick<MyTemplate, "id" | "name">,
  fields: Record<string, string>,
): Promise<void> {
  await saveBlob(
    await call(`${BASE}/${id(template.id)}/generate`, { method: "POST", body: JSON.stringify({ fields }) }),
    `${template.name}.docx`,
    "Could not create the document",
  );
}
