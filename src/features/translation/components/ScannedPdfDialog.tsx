"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ArrowRight, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { DialogOverlay, DialogPortal } from "@/features/ui/components/ui/dialog";
import { Button } from "@/features/ui/components/ui/button";

interface ScannedPdfDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onContinue: () => void;
  /** Sends the same file in the same design again, read more leniently. */
  onTryAnyway: () => void;
}

/** A page with its text drawn as lines: blurred and faint for a scan, crisp for a text PDF. */
function Page({ scanned }: { scanned?: boolean }) {
  return (
    <div
      className={
        scanned
          ? "flex h-[72px] w-14 flex-col gap-1.5 rounded-md bg-muted px-2 py-3 blur-[0.7px] opacity-70"
          : "flex h-[72px] w-14 flex-col gap-1.5 rounded-md bg-gray-200 px-2 py-3"
      }
    >
      {[0, 1, 2, 3, 4].map((i) => (
        <span
          key={i}
          className={scanned ? "h-0.5 rounded-full bg-muted-foreground/60" : "h-0.5 rounded-full bg-gray-600"}
          style={{ width: i === 4 ? "60%" : "100%" }}
        />
      ))}
    </div>
  );
}

/**
 * Shown when "same design" could not read any text in the file (a blank or poor scan). It is not
 * a failure the user caused, so it is a calm dialog with the fix that works, and a second try with
 * the user's own choice kept.
 */
export default function ScannedPdfDialog({ open, onOpenChange, onContinue, onTryAnyway }: ScannedPdfDialogProps) {
  const t = useTranslations("DocumentTranslationCard.scannedPdf");
  const tA = useTranslations("A11y");

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPortal>
        <DialogOverlay />
        <DialogPrimitive.Content
          className="bg-background data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 fixed top-1/2 left-1/2 z-50 w-[calc(100%-2rem)] max-w-[440px] -translate-x-1/2 -translate-y-1/2 rounded-2xl border px-8 pt-10 pb-7 text-center shadow-float-2 duration-200"
        >
          <DialogPrimitive.Close
            className="absolute top-4 right-4 rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            aria-label={tA("close")}
          >
            <X className="h-5 w-5" />
          </DialogPrimitive.Close>

          <div className="mb-6 flex items-center justify-center gap-4" aria-hidden="true">
            <Page scanned />
            <ArrowRight className="h-5 w-5 text-muted-foreground" />
            <Page />
          </div>

          <DialogPrimitive.Title className="sr-only">{t("title")}</DialogPrimitive.Title>
          <DialogPrimitive.Description className="text-base leading-relaxed text-foreground/85">
            {t("body")}
          </DialogPrimitive.Description>

          <Button
            type="button"
            onClick={onContinue}
            className="mt-6 h-auto w-full rounded-lg bg-green-600 py-3 text-base font-medium text-white hover:bg-green-700"
          >
            {t("continue")}
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={onTryAnyway}
            className="mt-2 h-auto w-full rounded-lg py-3 text-base font-medium text-muted-foreground hover:text-foreground"
          >
            {t("tryAnyway")}
          </Button>
        </DialogPrimitive.Content>
      </DialogPortal>
    </DialogPrimitive.Root>
  );
}
