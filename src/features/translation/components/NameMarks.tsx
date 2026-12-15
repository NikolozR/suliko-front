"use client";

import { useTranslations } from "next-intl";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/features/ui/components/ui/button";
import { ConfirmDialog } from "@/features/ui/components/ui/confirm-dialog";
import { NAME_LABEL } from "../utils/nameMarks";

/** Above the translation while red name marks are left in it; "Show" finds them in the editor. */
export function NameMarksBanner({ count, shown, onToggle }: { count: number; shown: boolean; onToggle: () => void }) {
  const t = useTranslations("NameMarks");
  if (count <= 0) return null;
  return (
    <div
      role="status"
      className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/30 dark:text-red-200"
    >
      <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1">{t("banner", { count, label: NAME_LABEL })}</span>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={onToggle}
        aria-pressed={shown}
        className="h-7 border-red-300 bg-white text-red-800 hover:bg-red-100 dark:border-red-800 dark:bg-transparent dark:text-red-200 dark:hover:bg-red-950/50"
      >
        {shown ? t("hide") : t("show")}
      </Button>
    </div>
  );
}

/** Asked before a download while marks are left: a missing name must not reach a client unnoticed. */
export function NameMarksWarning({
  open,
  onOpenChange,
  count,
  onDownload,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  count: number;
  onDownload: () => void;
}) {
  const t = useTranslations("NameMarks");
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t("warningTitle")}
      description={t("warningText", { count, label: NAME_LABEL })}
      confirmLabel={t("downloadAnyway")}
      cancelLabel={t("goBack")}
      onConfirm={() => {
        onOpenChange(false);
        onDownload();
      }}
    />
  );
}
