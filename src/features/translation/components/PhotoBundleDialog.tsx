"use client";

import { ChangeEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, ImagePlus, Loader2, RotateCw, X } from "lucide-react";
import toast from "react-hot-toast";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/features/ui/components/ui/dialog";
import { Button } from "@/features/ui/components/ui/button";
import { cn } from "@/shared/lib/utils";
import { MAX_DOCUMENT_UPLOAD_BYTES, formatBytes } from "../constants/uploadLimits";
import { MAX_PHOTOS, bundleName, isPhoto, moved } from "../utils/photoPages";
import type { PhotoPage } from "../utils/photosToPdf";

interface Item extends PhotoPage {
  id: number;
  url: string;
}

let nextId = 1;
const toItem = (file: File): Item => ({ id: nextId++, file, rotation: 0, url: URL.createObjectURL(file) });

/** A file handed on as if it had been picked: the page's own handler takes it from here. */
const asPicked = (file: File): ChangeEvent<HTMLInputElement> => {
  const transfer = new DataTransfer();
  transfer.items.add(file);
  return { target: { files: transfer.files, value: file.name } as HTMLInputElement } as ChangeEvent<HTMLInputElement>;
};

/**
 * Several photos picked or dropped at once become one document: put in order here, then made into
 * one PDF, a page each. One photo goes on as it is. Anything else picked with the photos is refused:
 * a document is translated one at a time.
 */
export function usePhotoBundle(onFileChange: (event: ChangeEvent<HTMLInputElement>) => void) {
  const t = useTranslations("PhotoBundle");
  const [items, setItems] = useState<Item[] | null>(null);

  const open = useCallback((files: File[]) => {
    setItems((now) => [...(now ?? []), ...files.map(toItem)].slice(0, MAX_PHOTOS));
    if (files.length > MAX_PHOTOS) toast.error(t("tooMany", { max: MAX_PHOTOS }));
  }, [t]);

  const handleFiles = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const files = Array.from(event.target.files ?? []);
      if (files.length < 2) {
        onFileChange(event);
        return;
      }
      if (event.target && "value" in event.target) {
        try {
          event.target.value = "";
        } catch {
          // A drop's stand-in target has nothing to clear.
        }
      }
      if (!files.every(isPhoto)) {
        toast.error(t("onlyPhotos"), { duration: 6000 });
        return;
      }
      open(files);
    },
    [onFileChange, open, t],
  );

  /** For "Add photos" on a single photo already chosen: it starts the list. */
  const startWith = useCallback((file: File) => open([file]), [open]);

  const dialog = (
    <PhotoBundleDialog
      items={items}
      setItems={setItems}
      onDone={(file) => onFileChange(asPicked(file))}
      onAdd={open}
    />
  );

  return { handleFiles, startWith, dialog };
}

function PhotoBundleDialog({
  items,
  setItems,
  onDone,
  onAdd,
}: {
  items: Item[] | null;
  setItems: (update: Item[] | null | ((now: Item[] | null) => Item[] | null)) => void;
  onDone: (file: File) => void;
  onAdd: (files: File[]) => void;
}) {
  const t = useTranslations("PhotoBundle");
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState<number | null>(null);
  const addInput = useRef<HTMLInputElement>(null);
  const list = useMemo(() => items ?? [], [items]);

  // Thumbnails are object URLs: let them go with the dialog.
  const urls = useRef(new Set<string>());
  useEffect(() => {
    list.forEach((item) => urls.current.add(item.url));
  }, [list]);
  const close = useCallback(() => {
    urls.current.forEach((url) => URL.revokeObjectURL(url));
    urls.current.clear();
    setItems(null);
    setBusy(false);
  }, [setItems]);

  const move = (from: number, to: number) => setItems((now) => (now ? moved(now, from, to) : now));
  const rotate = (index: number) =>
    setItems((now) =>
      now ? now.map((item, i) => (i === index ? { ...item, rotation: (((item.rotation + 90) % 360) as Item["rotation"]) } : item)) : now,
    );
  const remove = (index: number) => setItems((now) => (now ? now.filter((_, i) => i !== index) : now));

  const combine = async () => {
    if (list.length === 0) return;
    // One photo, not turned, is sent as it is: nothing to combine.
    if (list.length === 1 && list[0].rotation === 0) {
      const file = list[0].file;
      close();
      onDone(file);
      return;
    }
    setBusy(true);
    try {
      const { photosToPdf } = await import("../utils/photosToPdf");
      const pdf = await photosToPdf(list, bundleName(list[0].file.name, list.length));
      if (pdf.size > MAX_DOCUMENT_UPLOAD_BYTES) {
        toast.error(t("tooLarge", { size: formatBytes(pdf.size), max: formatBytes(MAX_DOCUMENT_UPLOAD_BYTES) }), { duration: 8000 });
        setBusy(false);
        return;
      }
      close();
      onDone(pdf);
    } catch (error) {
      console.error("Combining photos failed:", error);
      toast.error(t("failed"), { duration: 6000 });
      setBusy(false);
    }
  };

  return (
    <Dialog open={items !== null} onOpenChange={(open) => !open && !busy && close()}>
      <DialogContent className="mx-4 flex max-h-[90vh] w-full flex-col overflow-hidden sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>

        <ol className="mt-2 grid flex-1 grid-cols-2 gap-3 overflow-y-auto p-1 sm:grid-cols-3 md:grid-cols-4" aria-label={t("listLabel")}>
          {list.map((item, index) => (
            <li
              key={item.id}
              draggable={!busy}
              onDragStart={(event) => {
                setDragging(index);
                event.dataTransfer.effectAllowed = "move";
              }}
              onDragOver={(event) => {
                if (dragging === null) return;
                event.preventDefault();
                if (dragging !== index) {
                  move(dragging, index);
                  setDragging(index);
                }
              }}
              onDragEnd={() => setDragging(null)}
              className={cn(
                "group relative flex flex-col overflow-hidden rounded-lg border border-border bg-muted/40",
                dragging === index && "opacity-50 ring-2 ring-accent-text",
              )}
            >
              <div className="flex aspect-[3/4] cursor-grab items-center justify-center overflow-hidden bg-card active:cursor-grabbing">
                {/* eslint-disable-next-line @next/next/no-img-element -- a local object URL, nothing to optimise */}
                <img
                  src={item.url}
                  alt={t("photoAlt", { number: index + 1, name: item.file.name })}
                  className="max-h-full max-w-full object-contain transition-transform duration-200"
                  style={{ transform: `rotate(${item.rotation}deg)${item.rotation % 180 ? " scale(0.75)" : ""}` }}
                  draggable={false}
                />
              </div>
              <span className="absolute left-1.5 top-1.5 rounded-full bg-background/90 px-2 py-0.5 text-xs font-semibold tabular-nums shadow-sm">
                {t("page", { number: index + 1 })}
              </span>
              <button
                type="button"
                onClick={() => remove(index)}
                disabled={busy}
                aria-label={t("remove", { number: index + 1 })}
                title={t("remove", { number: index + 1 })}
                className="absolute right-1.5 top-1.5 rounded-full bg-background/90 p-1 text-muted-foreground shadow-sm hover:text-destructive"
              >
                <X className="h-3.5 w-3.5" aria-hidden />
              </button>
              <div className="flex items-center justify-between gap-1 border-t border-border bg-background/60 px-1 py-1">
                <Button type="button" variant="ghost" size="icon" className="h-7 w-7" disabled={busy || index === 0}
                  onClick={() => move(index, index - 1)} aria-label={t("earlier", { number: index + 1 })} title={t("earlier", { number: index + 1 })}>
                  <ChevronLeft className="h-4 w-4" aria-hidden />
                </Button>
                <Button type="button" variant="ghost" size="icon" className="h-7 w-7" disabled={busy}
                  onClick={() => rotate(index)} aria-label={t("rotate", { number: index + 1 })} title={t("rotate", { number: index + 1 })}>
                  <RotateCw className="h-4 w-4" aria-hidden />
                </Button>
                <Button type="button" variant="ghost" size="icon" className="h-7 w-7" disabled={busy || index === list.length - 1}
                  onClick={() => move(index, index + 1)} aria-label={t("later", { number: index + 1 })} title={t("later", { number: index + 1 })}>
                  <ChevronRight className="h-4 w-4" aria-hidden />
                </Button>
              </div>
            </li>
          ))}
          {list.length < MAX_PHOTOS && (
            <li>
              <button
                type="button"
                onClick={() => addInput.current?.click()}
                disabled={busy}
                className="flex aspect-[3/4] w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border text-sm text-muted-foreground transition-colors hover:border-accent-text/60 hover:text-accent-text"
              >
                <ImagePlus className="h-6 w-6" aria-hidden />
                {t("add")}
              </button>
              <input
                ref={addInput}
                type="file"
                accept=".jpg,.jpeg,.png"
                multiple
                className="hidden"
                onChange={(event) => {
                  const files = Array.from(event.target.files ?? []).filter(isPhoto);
                  event.target.value = "";
                  if (files.length) onAdd(files);
                }}
              />
            </li>
          )}
        </ol>

        <DialogFooter className="mt-4 flex flex-col-reverse gap-2 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-muted-foreground sm:mr-auto">{t("hint")}</p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button type="button" variant="outline" onClick={close} disabled={busy}>
              {t("cancel")}
            </Button>
            <Button type="button" onClick={combine} disabled={busy || list.length === 0} className="suliko-default-bg text-white hover:opacity-90">
              {busy && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" aria-hidden />}
              {busy ? t("combining") : t("combine", { count: list.length })}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
