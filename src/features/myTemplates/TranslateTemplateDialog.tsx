"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowRightLeft, Loader2 } from "lucide-react";

import { useRouter } from "@/i18n/navigation";
import { Button } from "@/features/ui/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/features/ui/components/ui/dialog";
import LanguageSelect from "@/features/translation/components/LanguageSelect";
import { startTranslationProject } from "@/features/translation/utils/startTranslationProject";
import { DocumentTranslateError } from "@/features/translation/services/translationService";
import { useDocumentTranslationStore } from "@/features/translation/store/documentTranslationStore";
import { DEFAULT_DOCUMENT_OUTPUT_FORMAT, type PrepareUploadResponse } from "@/features/translation/types/types.Translation";
import { uploadOriginalForChat } from "@/features/chatHistory";
import { saveOriginalFileForChat } from "@/shared/utils/fileStorage";
import { useUserStore } from "@/features/auth/store/userStore";
import { generateTemplateFile, prepareTemplateTranslation } from "./service";
import type { MyTemplate } from "./types";

type Step = "languages" | "confirm";

/**
 * Translate & download: the filled template goes through the normal translation flow, with
 * prepare-translation in place of the file upload. Pick the languages, see what it costs
 * (nothing is charged yet), confirm, and the usual translating/editing view opens.
 */
export default function TranslateTemplateDialog({
  template, values, open, onOpenChange,
}: {
  template: MyTemplate;
  /** The filled-in values. They stay with the caller, so a failure here loses nothing. */
  values: Record<string, string>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("MyTemplates");
  const tCard = useTranslations("DocumentTranslationCard");
  const tCommon = useTranslations("CommonLanguageSelect");
  const router = useRouter();
  const { userProfile, fetchUserProfile } = useUserStore();

  const [step, setStep] = useState<Step>("languages");
  const [source, setSource] = useState(() => useDocumentTranslationStore.getState().currentSourceLanguageId);
  const [target, setTarget] = useState(() => useDocumentTranslationStore.getState().currentTargetLanguageId);
  const [prepared, setPrepared] = useState<PrepareUploadResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const balance = Math.floor(userProfile?.balance ?? 0);
  const pages = prepared?.pageCount ?? 0;
  const short = prepared !== null && pages > balance;

  function close(next: boolean) {
    if (busy) return;
    if (!next) { setStep("languages"); setPrepared(null); setError(""); }
    onOpenChange(next);
  }

  async function prepare() {
    setBusy(true);
    setError("");
    try {
      setPrepared(await prepareTemplateTranslation(template, values));
      fetchUserProfile().catch(() => {});
      setStep("confirm");
    } catch (err) {
      // Nothing was charged; the values are still in the form, so retry or just download.
      setError(err instanceof Error ? err.message : t("prepareFailed"));
    } finally {
      setBusy(false);
    }
  }

  async function confirm() {
    if (!prepared) return;
    setBusy(true);
    setError("");
    try {
      // The same call as a normal upload; only the prepared file differs.
      const stand = new File([], prepared.fileName || `${template.name}.pdf`, { type: prepared.mimeType });
      const { chatId } = await startTranslationProject(
        { currentFile: [stand], currentTargetLanguageId: target, currentSourceLanguageId: source } as never,
        prepared.pageCount,
        undefined,
        DEFAULT_DOCUMENT_OUTPUT_FORMAT,
        { prepared },
      );

      // The viewer's left side shows the original of the chat: store the filled document for it.
      try {
        const original = await generateTemplateFile(template, values);
        await uploadOriginalForChat(chatId, original).catch(() => {});
        await saveOriginalFileForChat(chatId, original).catch(() => {});
      } catch { /* the translation is running; only the preview is missing */ }

      useDocumentTranslationStore.getState().setChatId(chatId);
      window.dispatchEvent(new Event("translations-updated"));
      void fetchUserProfile().catch(() => {});
      router.push(`/translations/${chatId}`);
    } catch (err) {
      if (err instanceof DocumentTranslateError && err.reason === "insufficientBalance") {
        setError(tCard("translateError.insufficientBalance"));
        fetchUserProfile().catch(() => {});
      } else if (err instanceof DocumentTranslateError && err.reason === "sameLanguage") {
        setError(tCard("translateError.sameLanguage"));
      } else if (err instanceof DocumentTranslateError && err.reason === "fileChanged") {
        setError(tCard("translateError.fileChanged"));
        setPrepared(null);
        setStep("languages");
      } else {
        setError(err instanceof Error && err.message.trim() ? err.message : tCard("progress.unexpectedError"));
      }
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("translateTitle")}</DialogTitle>
          <DialogDescription>{step === "languages" ? t("translateHint") : t("translateConfirmHint")}</DialogDescription>
        </DialogHeader>

        {error && (
          <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>
        )}

        {step === "languages" ? (
          <div className="grid gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-end">
            <div className="space-y-1.5 text-sm font-medium">
              {tCard("sourceLanguage")}
              <LanguageSelect value={source} onChange={setSource} detectOption={tCommon("automaticDetection")} />
            </div>
            <ArrowRightLeft className="mx-auto hidden size-4 text-muted-foreground sm:mb-3 sm:block" aria-hidden />
            <div className="space-y-1.5 text-sm font-medium">
              {tCard("targetLanguage")}
              <LanguageSelect value={target} onChange={setTarget} />
            </div>
          </div>
        ) : (
          <dl className="grid grid-cols-3 gap-3 rounded-lg bg-muted p-3 text-center">
            <div><dd className="text-lg font-semibold tabular-nums">{pages}</dd><dt className="text-xs text-muted-foreground">{t("pagesCharged", { count: pages })}</dt></div>
            <div><dd className="text-lg font-semibold tabular-nums">{balance}</dd><dt className="text-xs text-muted-foreground">{t("yourBalance")}</dt></div>
            <div><dd className={`text-lg font-semibold tabular-nums ${short ? "text-destructive" : ""}`}>{balance - pages}</dd><dt className="text-xs text-muted-foreground">{t("balanceAfter")}</dt></div>
          </dl>
        )}
        {step === "confirm" && short && <p className="text-sm text-destructive">{tCard("translateError.insufficientBalance")}</p>}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => close(false)} disabled={busy}>{t("cancel")}</Button>
          {step === "languages" ? (
            <Button type="button" onClick={prepare} disabled={busy || target <= 0 || target === source}>
              {busy && <Loader2 className="size-4 animate-spin" />}
              {busy ? t("preparing") : t("continue")}
            </Button>
          ) : (
            <Button type="button" onClick={confirm} disabled={busy || short}>
              {busy && <Loader2 className="size-4 animate-spin" />}
              {busy ? t("starting") : t("confirmTranslate", { count: pages })}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
