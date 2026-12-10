"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowLeft, Download, Languages, Loader2 } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { Button } from "@/features/ui/components/ui/button";
import { Input } from "@/features/ui/components/ui/input";
import { Card } from "@/features/ui/components/ui/card";
import { Skeleton } from "@/features/ui/components/ui/skeleton";
import { LoadError } from "@/shared/components/LoadError";
import { useDocumentTitle } from "@/shared/hooks/useDocumentTitle";
import { generateFromTemplate, getMyTemplate } from "./service";
import TranslateTemplateDialog from "./TranslateTemplateDialog";
import type { MyTemplate } from "./types";

/** Fill a template in: one input per field, then Download the finished .docx. */
export default function UseTemplate({ templateId }: { templateId: string }) {
  const t = useTranslations("MyTemplates");
  const [template, setTemplate] = useState<MyTemplate | null>(null);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [translating, setTranslating] = useState(false);
  useDocumentTitle(template?.name ?? t("use"));

  function load() {
    setLoadError(null);
    getMyTemplate(templateId).then(setTemplate).catch(setLoadError);
  }
  useEffect(load, [templateId]);

  async function download() {
    if (!template) return;
    setBusy(true);
    setError("");
    try {
      await generateFromTemplate(template, values);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("generateFailed"));
    } finally {
      setBusy(false);
    }
  }

  if (loadError) return <div className="p-4 sm:p-6"><LoadError error={loadError} onRetry={load} /></div>;
  if (!template) return <div className="mx-auto max-w-2xl space-y-4 p-4 sm:p-6"><Skeleton className="h-10 w-1/2" /><Skeleton className="h-64 w-full" /></div>;

  const fields = [...template.fields].sort((a, b) => a.order - b.order);

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6 p-4 sm:p-6">
      <div className="flex items-center gap-3">
        <Button asChild variant="ghost" size="icon" aria-label={t("back")}>
          <Link href="/templates"><ArrowLeft className="size-4" /></Link>
        </Button>
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-semibold">{template.name}</h1>
          <p className="text-sm text-muted-foreground">{t("fillHint")}</p>
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>
      )}

      <form
        onSubmit={(e) => { e.preventDefault(); void download(); }}
        className="space-y-4"
      >
        <Card className="gap-4 p-4">
          {fields.length === 0 && <p className="text-sm text-muted-foreground">{t("noFields")}</p>}
          {fields.map((f) => (
            <label key={f.key} className="space-y-1.5 text-sm font-medium">
              {f.label}
              <Input value={values[f.key] ?? ""} onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))} />
              {f.description && <span className="block text-xs font-normal text-muted-foreground">{f.description}</span>}
            </label>
          ))}
        </Card>
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outline" disabled={busy} onClick={() => setTranslating(true)}>
            <Languages className="size-4" />{t("translateDownload")}
          </Button>
          <Button type="submit" disabled={busy}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
            {busy ? t("generating") : t("download")}
          </Button>
        </div>
      </form>

      <TranslateTemplateDialog template={template} values={values} open={translating} onOpenChange={setTranslating} />
    </div>
  );
}
