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
}

/** A page with its text drawn as lines: blurred and faint for a scan, crisp for a text PDF. */
function Page({ scanned }: { scanned?: boolean }) {
  return (
    <div
      className={
        scanned
          ? "flex h-12 w-[38px] flex-col gap-1 rounded-[4px] bg-muted px-1.5 py-2 blur-[0.6px] opacity-70"
          : "flex h-12 w-[38px] flex-col gap-1 rounded-[4px] bg-gray-200 px-1.5 py-2"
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
 * Shown when "same design" was chosen for a PDF without a text layer. It is not a
 * failure the user caused, so it is a calm dialog with the one fix, not a red alert.
 */
export default function ScannedPdfDialog({ open, onOpenChange, onContinue }: ScannedPdfDialogProps) {
  const t = useTranslations("DocumentTranslationCard.scannedPdf");
  const tA = useTranslations("A11y");

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPortal>
        <DialogOverlay />
        <DialogPrimitive.Content
          className="bg-background data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 fixed top-1/2 left-1/2 z-50 w-[calc(100%-2rem)] max-w-[340px] -translate-x-1/2 -translate-y-1/2 rounded-xl border px-[22px] pt-[26px] pb-5 text-center shadow-float-2 duration-200"
        >
          <DialogPrimitive.Close
            className="absolute top-3 right-3 rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            aria-label={tA("close")}
          >
            <X className="h-[18px] w-[18px]" />
          </DialogPrimitive.Close>

          <div className="mb-4 flex items-center justify-center gap-2.5" aria-hidden="true">
            <Page scanned />
            <ArrowRight className="h-4 w-4 text-muted-foreground" />
            <Page />
          </div>

          <DialogPrimitive.Title className="sr-only">{t("title")}</DialogPrimitive.Title>
          <DialogPrimitive.Description className="text-sm leading-relaxed text-foreground/80">
            {t("body")}
          </DialogPrimitive.Description>

          <Button
            type="button"
            onClick={onContinue}
            className="mt-[18px] h-auto w-full rounded-lg bg-green-600 py-2.5 text-sm font-medium text-white hover:bg-green-700"
          >
            {t("continue")}
          </Button>
        </DialogPrimitive.Content>
      </DialogPortal>
    </DialogPrimitive.Root>
  );
}
