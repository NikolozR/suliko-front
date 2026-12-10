"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { AlertTriangle, ArrowDown, ArrowUp, ArrowLeft, Loader2, Trash2, Upload } from "lucide-react";

import { Link, useRouter } from "@/i18n/navigation";
import { Button } from "@/features/ui/components/ui/button";
import { Input } from "@/features/ui/components/ui/input";
import { Card } from "@/features/ui/components/ui/card";
import { Skeleton } from "@/features/ui/components/ui/skeleton";
import { LoadError } from "@/shared/components/LoadError";
import { useDocumentTitle } from "@/shared/hooks/useDocumentTitle";
import {
  createMyTemplate, downloadTemplateFile, getMyTemplate, listAvailableTemplates,
  updateMyTemplate, uploadTemplateDocx,
} from "./service";
import { MAX_TEMPLATE_BYTES, type MyTemplate, type TemplateField } from "./types";

const SUGGESTED_TYPES = ["passport", "birth-certificate", "marriage-certificate", "diploma", "power-of-attorney"];

const labelFromKey = (key: string) => key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
const renumber = (fields: TemplateField[]) => fields.map((f, i) => ({ ...f, order: i + 1 }));

/** Add a template (no `templateId`) or edit one of the person's own. */
export default function TemplateForm({ templateId }: { templateId?: string }) {
  const t = useTranslations("MyTemplates");
  const router = useRouter();
  const isEdit = Boolean(templateId);
  useDocumentTitle(isEdit ? t("editTitle") : t("newTitle"));

  const [loading, setLoading] = useState(isEdit);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [original, setOriginal] = useState<MyTemplate | null>(null);

  const [name, setName] = useState("");
  const [documentType, setDocumentType] = useState("");
  const [country, setCountry] = useState("");
  const [fileId, setFileId] = useState("");
  const [fileName, setFileName] = useState("");
  const [placeholders, setPlaceholders] = useState<string[] | null>(null);
  const [replaced, setReplaced] = useState(false);
  const [fields, setFields] = useState<TemplateField[]>([]);
  const [knownTypes, setKnownTypes] = useState<string[]>(SUGGESTED_TYPES);

  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  function loadTemplate() {
    if (!templateId) return;
    setLoading(true);
    getMyTemplate(templateId)
      .then((x) => {
        setOriginal(x);
        setName(x.name);
        setDocumentType(x.document_type);
        setCountry(x.country ?? "");
        setFileId(x.docx_file_id);
        setFields([...x.fields].sort((a, b) => a.order - b.order));
        setLoadError(null);
      })
      .catch(setLoadError)
      .finally(() => setLoading(false));
  }
  useEffect(loadTemplate, [templateId]);

  // Suggest the types already in use, and still allow a new one.
  useEffect(() => {
    listAvailableTemplates()
      .then((list) => setKnownTypes([...new Set([...list.map((x) => x.document_type).filter(Boolean), ...SUGGESTED_TYPES])]))
      .catch(() => {});
  }, []);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");

    // Checked here so nothing is uploaded; the API checks again.
    if (!file.name.toLowerCase().endsWith(".docx")) return setError(t("notDocx"));
    if (file.size > MAX_TEMPLATE_BYTES) return setError(t("tooBig"));

    setUploading(true);
    try {
      const data = await uploadTemplateDocx(file);
      setFileId(data.id);
      setFileName(file.name);
      setPlaceholders(data.placeholders);
      setReplaced(isEdit);
      // New placeholders get a field; existing fields keep their labels and order.
      setFields((prev) => {
        const have = new Set(prev.map((f) => f.key));
        const added = data.placeholders
          .filter((k) => !have.has(k))
          .map((key) => ({ key, label: labelFromKey(key), description: "", order: 0 }));
        return renumber([...prev, ...added]);
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : t("uploadFailed"));
    } finally {
      setUploading(false);
    }
  }

  const patchField = (i: number, patch: Partial<TemplateField>) =>
    setFields((prev) => prev.map((f, idx) => (idx === i ? { ...f, ...patch } : f)));
  const moveField = (i: number, dir: -1 | 1) =>
    setFields((prev) => {
      const j = i + dir;
      if (j < 0 || j >= prev.length) return prev;
      const next = [...prev];
      [next[i], next[j]] = [next[j], next[i]];
      return renumber(next);
    });
  const removeField = (i: number) => setFields((prev) => renumber(prev.filter((_, idx) => idx !== i)));

  const unmatched = useMemo(
    () => (placeholders ? fields.filter((f) => !placeholders.includes(f.key)).map((f) => f.key) : []),
    [fields, placeholders],
  );

  async function save() {
    if (!fileId) return setError(t("fileRequired"));
    if (!name.trim()) return setError(t("nameRequired"));
    if (!documentType.trim()) return setError(t("typeRequired"));

    setSaving(true);
    setError("");
    try {
      const payload = {
        name: name.trim(),
        document_type: documentType.trim(),
        country: country.trim(),
        fields: renumber(fields.map((f) => ({ ...f, label: f.label.trim() || labelFromKey(f.key) }))),
      };
      if (templateId) {
        await updateMyTemplate(templateId, { ...payload, ...(fileId !== original?.docx_file_id ? { docx_file_id: fileId } : {}) });
      } else {
        await createMyTemplate({ ...payload, docx_file_id: fileId });
      }
      router.push("/templates");
    } catch (err) {
      // Validation and the 50-template limit arrive as a message to show.
      setError(err instanceof Error ? err.message : t("saveFailed"));
      setSaving(false);
    }
  }

  if (loadError) return <div className="p-4 sm:p-6"><LoadError error={loadError} onRetry={loadTemplate} /></div>;
  if (loading) return <div className="mx-auto max-w-3xl space-y-4 p-4 sm:p-6"><Skeleton className="h-10 w-1/2" /><Skeleton className="h-64 w-full" /></div>;

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 p-4 sm:p-6">
      <div className="flex items-center gap-3">
        <Button asChild variant="ghost" size="icon" aria-label={t("back")}>
          <Link href="/templates"><ArrowLeft className="size-4" /></Link>
        </Button>
        <h1 className="text-2xl font-semibold">{isEdit ? t("editTitle") : t("newTitle")}</h1>
      </div>

      {error && (
        <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}

      <Card className="gap-3 p-4">
        <h2 className="font-medium">{t("file")}</h2>
        <p className="text-sm text-muted-foreground">{t("fileHint")}</p>
        <input ref={fileInput} type="file" hidden accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={onFile} />
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" variant="outline" disabled={uploading} onClick={() => fileInput.current?.click()}>
            {uploading ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
            {uploading ? t("uploading") : isEdit || fileId ? t("replaceFile") : t("chooseFile")}
          </Button>
          {fileName && <span className="truncate text-sm">{fileName}</span>}
          {isEdit && original && !fileName && (
            <Button type="button" variant="link" size="sm" onClick={() => downloadTemplateFile(original).catch((e) => setError(e.message))}>
              {t("downloadCurrent")}
            </Button>
          )}
        </div>
        {replaced && (
          <p className="flex items-start gap-2 rounded-md bg-amber-500/10 px-3 py-2 text-sm text-amber-700 dark:text-amber-400">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />{t("replaceWarning")}
          </p>
        )}
        {placeholders && (
          <div className="text-sm">
            <p className="font-medium">{placeholders.length ? t("placeholdersFound", { count: placeholders.length }) : t("noPlaceholders")}</p>
            <p className="mt-1 flex flex-wrap gap-1.5">
              {placeholders.map((p) => <code key={p} className="rounded bg-muted px-1.5 py-0.5 text-xs">{`{{${p}}}`}</code>)}
            </p>
          </div>
        )}
      </Card>

      <Card className="gap-4 p-4">
        <label className="space-y-1.5 text-sm font-medium">
          {t("name")}
          <Input value={name} maxLength={200} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="space-y-1.5 text-sm font-medium">
          {t("docType")}
          <Input list="template-types" value={documentType} maxLength={100} onChange={(e) => setDocumentType(e.target.value)} />
          <datalist id="template-types">{knownTypes.map((x) => <option key={x} value={x} />)}</datalist>
          <span className="block text-xs font-normal text-muted-foreground">{t("docTypeHint")}</span>
        </label>
        <label className="space-y-1.5 text-sm font-medium">
          {t("country")}
          <Input value={country} maxLength={100} onChange={(e) => setCountry(e.target.value)} />
        </label>
      </Card>

      <Card className="gap-3 p-4">
        <h2 className="font-medium">{t("fields")}</h2>
        <p className="text-sm text-muted-foreground">{t("fieldsHint")}</p>
        {fields.length === 0 && <p className="text-sm text-muted-foreground">{t("noFields")}</p>}
        <ul className="space-y-3">
          {fields.map((f, i) => (
            <li key={f.key} className="space-y-2 rounded-md border p-3">
              <div className="flex items-center gap-2">
                <code className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{`{{${f.key}}}`}</code>
                {unmatched.includes(f.key) && <span className="text-xs text-amber-600">{t("notInFile")}</span>}
                <Button type="button" size="icon" variant="ghost" disabled={i === 0} onClick={() => moveField(i, -1)} aria-label={t("moveUp")}><ArrowUp className="size-4" /></Button>
                <Button type="button" size="icon" variant="ghost" disabled={i === fields.length - 1} onClick={() => moveField(i, 1)} aria-label={t("moveDown")}><ArrowDown className="size-4" /></Button>
                <Button type="button" size="icon" variant="ghost" onClick={() => removeField(i)} aria-label={t("removeField")}><Trash2 className="size-4" /></Button>
              </div>
              <Input value={f.label} placeholder={t("fieldLabel")} aria-label={t("fieldLabel")} onChange={(e) => patchField(i, { label: e.target.value })} />
              <Input value={f.description} placeholder={t("fieldDescription")} aria-label={t("fieldDescription")} onChange={(e) => patchField(i, { description: e.target.value })} />
            </li>
          ))}
        </ul>
      </Card>

      <div className="flex justify-end gap-2">
        <Button asChild variant="outline"><Link href="/templates">{t("cancel")}</Link></Button>
        <Button onClick={save} disabled={saving || uploading}>
          {saving && <Loader2 className="size-4 animate-spin" />}
          {saving ? t("saving") : t("save")}
        </Button>
      </div>
    </div>
  );
}
