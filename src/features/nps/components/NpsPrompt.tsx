"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { X } from "lucide-react";
import { Button } from "@/features/ui/components/ui/button";
import { Textarea } from "@/features/ui/components/ui/textarea";
import { useAuthStore } from "@/features/auth/store/authStore";
import { useUserStore } from "@/features/auth/store/userStore";
import { cn } from "@/shared/lib/utils";

const STORAGE_KEY = "suliko-nps-v1";
/** After an answer, ask again no sooner than this. */
const ANSWERED_COOLDOWN_MS = 90 * 24 * 60 * 60 * 1000;
/** After "Not now" or the close button. */
const DISMISSED_COOLDOWN_MS = 14 * 24 * 60 * 60 * 1000;
/** Let the person get on with what they came for before asking anything. */
const SHOW_AFTER_MS = 45_000;
const MAX_COMMENT = 1000;

interface Saved {
  answeredAt?: number;
  dismissedAt?: number;
}

function readSaved(): Saved {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}") as Saved;
  } catch {
    return {};
  }
}

function writeSaved(patch: Saved) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...readSaved(), ...patch }));
  } catch {
    /* private mode: it just asks again next time */
  }
}

function isDue(): boolean {
  const { answeredAt, dismissedAt } = readSaved();
  const now = Date.now();
  if (answeredAt && now - answeredAt < ANSWERED_COOLDOWN_MS) return false;
  if (dismissedAt && now - dismissedAt < DISMISSED_COOLDOWN_MS) return false;
  return true;
}

/**
 * The one-question NPS survey: 0 to 10, then an optional "why". A small card in the
 * corner, never a modal. Asked to signed-in people only, once the page has been open
 * a while, then not again for 90 days after an answer or 14 after "Not now".
 */
export default function NpsPrompt() {
  const t = useTranslations("Nps");
  const locale = useLocale();
  const pathname = usePathname();
  const token = useAuthStore((s) => s.token);
  const profile = useUserStore((s) => s.userProfile);

  const [visible, setVisible] = useState(false);
  const [score, setScore] = useState<number | null>(null);
  const [comment, setComment] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!token || visible) return;
    const id = setTimeout(() => {
      if (isDue()) setVisible(true);
    }, SHOW_AFTER_MS);
    return () => clearTimeout(id);
  }, [token, visible]);

  // Signed out while it was open.
  useEffect(() => {
    if (!token) setVisible(false);
  }, [token]);

  // The thank-you goes away on its own.
  useEffect(() => {
    if (!sent) return;
    const id = setTimeout(() => setVisible(false), 4000);
    return () => clearTimeout(id);
  }, [sent]);

  if (!visible) return null;

  const dismiss = () => {
    if (!sent) writeSaved({ dismissedAt: Date.now() });
    setVisible(false);
  };

  const submit = async () => {
    if (score === null) return;
    setSending(true);
    setFailed(false);
    try {
      const res = await fetch("/api/nps", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          score,
          comment: comment.trim(),
          locale,
          page: pathname,
          user: profile
            ? {
                id: profile.id,
                name: `${profile.firstName ?? ""} ${profile.lastName ?? ""}`.trim(),
                email: profile.email,
                phone: profile.phoneNUmber,
              }
            : undefined,
        }),
      });
      if (!res.ok) throw new Error(String(res.status));
      writeSaved({ answeredAt: Date.now() });
      setSent(true);
    } catch {
      setFailed(true);
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-label={t("title")}
      className="fixed z-50 bottom-20 right-3 md:bottom-24 md:right-4 w-[min(94vw,24rem)] rounded-xl border border-border bg-background p-4 shadow-float-3"
    >
      <button
        type="button"
        onClick={dismiss}
        aria-label={t("close")}
        className="absolute right-2 top-2 rounded-md p-1.5 text-muted-foreground hover:text-foreground"
      >
        <X className="size-4" />
      </button>

      {sent ? (
        <p role="status" className="pr-6 text-sm text-foreground">
          {t("thanks")}
        </p>
      ) : (
        <>
          <p className="pr-6 text-sm font-medium text-foreground">{t("question")}</p>

          <div className="mt-3 grid grid-cols-11 gap-1" role="group" aria-label={t("question")}>
            {Array.from({ length: 11 }, (_, n) => (
              <button
                key={n}
                type="button"
                onClick={() => setScore(n)}
                aria-label={t("scoreLabel", { n })}
                aria-pressed={score === n}
                className={cn(
                  "h-9 rounded-md border text-sm font-medium transition-colors",
                  score === n
                    ? "border-suliko-default-color bg-suliko-default-color text-white"
                    : "border-border hover:bg-muted"
                )}
              >
                {n}
              </button>
            ))}
          </div>
          <div className="mt-1 flex justify-between text-xs text-muted-foreground">
            <span>{t("low")}</span>
            <span>{t("high")}</span>
          </div>

          {score !== null && (
            <div className="mt-3 space-y-2">
              <label htmlFor="nps-comment" className="text-xs text-muted-foreground">
                {t("reason")}
              </label>
              <Textarea
                id="nps-comment"
                value={comment}
                onChange={(e) => setComment(e.target.value.slice(0, MAX_COMMENT))}
                placeholder={t("placeholder")}
                rows={3}
              />
              {failed && (
                <p role="alert" className="text-xs text-red-700 dark:text-red-400">
                  {t("error")}
                </p>
              )}
            </div>
          )}

          <div className="mt-3 flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={dismiss}>
              {t("later")}
            </Button>
            <Button type="button" size="sm" onClick={submit} disabled={score === null || sending}>
              {sending ? t("sending") : t("send")}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
