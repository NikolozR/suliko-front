"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Lock } from "lucide-react";

import { Badge } from "@/features/ui/components/ui/badge";
import { listAvailableTemplates } from "./service";
import type { MyTemplate } from "./types";

/**
 * Where a template is chosen: the person's own first, then the shared ones, from `available`.
 * Private ones carry a "Private" badge.
 */
export function TemplatePicker({
  value,
  onChange,
  documentType,
}: {
  value: string | null;
  onChange: (template: MyTemplate | null) => void;
  documentType?: string;
}) {
  const t = useTranslations("MyTemplates");
  const [templates, setTemplates] = useState<MyTemplate[]>([]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    listAvailableTemplates(documentType)
      .then((list) => live && setTemplates(list))
      .catch(() => live && setFailed(true));
    return () => { live = false; };
  }, [documentType]);

  if (failed) return <p className="text-sm text-destructive">{t("loadFailed")}</p>;

  return (
    <div role="radiogroup" aria-label={t("pick")} className="space-y-2">
      {templates.map((x) => (
        <button
          key={x.id}
          type="button"
          role="radio"
          aria-checked={value === x.id}
          onClick={() => onChange(x)}
          className={`flex w-full items-center gap-2 rounded-md border px-3 py-2 text-left text-sm transition-colors ${
            value === x.id ? "border-primary bg-primary/5" : "hover:bg-muted"
          }`}
        >
          <span className="min-w-0 flex-1 truncate">{x.name}</span>
          <span className="text-muted-foreground">{x.document_type}</span>
          {x.is_private && <Badge variant="secondary"><Lock />{t("private")}</Badge>}
        </button>
      ))}
    </div>
  );
}
