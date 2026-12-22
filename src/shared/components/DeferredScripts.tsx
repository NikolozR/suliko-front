"use client";

import { useEffect } from "react";

export interface DeferredScript {
  id: string;
  /** External script address. */
  src?: string;
  /** Inline code, run after `src` has loaded if both are given. */
  code?: string;
  /** "chat": not loaded with the page, only when someone opens the support chat. */
  until?: "chat";
}

/**
 * Stands in for Crisp's queue until the chat is asked for: whatever the site
 * tells the chat is kept, and the first "open" loads it. Crisp then runs the queue.
 */
function loadOnChatOpen(load: () => void) {
  const page = window as unknown as { $crisp?: unknown[] };
  if (page.$crisp) return;
  const queue: unknown[] = [];
  queue.push = (...commands: unknown[]) => {
    if (commands.some((c) => Array.isArray(c) && c[1] === "chat:open")) load();
    return Array.prototype.push.apply(queue, commands);
  };
  page.$crisp = queue;
}

/**
 * Third-party scripts (analytics, chat, heatmaps) load only once the page is
 * usable: on the visitor's first interaction, or a few seconds after the page
 * has loaded, whichever comes first. They no longer compete with the page's own
 * scripts for the main thread while it is becoming interactive.
 */
const FALLBACK_DELAY_MS = 4000;

function inject({ id, src, code }: DeferredScript, nonce?: string) {
  if (document.getElementById(id)) return;
  const el = document.createElement("script");
  el.id = id;
  // A workspace document's policy runs only scripts that carry its nonce.
  if (nonce) el.nonce = nonce;
  if (src) {
    el.src = src;
    el.async = true;
    if (code) el.onload = () => run(`${id}-init`, code, nonce);
  } else if (code) {
    el.text = code;
  }
  document.head.appendChild(el);
}

function run(id: string, code: string, nonce?: string) {
  if (document.getElementById(id)) return;
  const el = document.createElement("script");
  el.id = id;
  if (nonce) el.nonce = nonce;
  el.text = code;
  document.head.appendChild(el);
}

export default function DeferredScripts({ scripts, nonce }: { scripts: DeferredScript[]; nonce?: string }) {
  useEffect(() => {
    const waiting = scripts.filter((script) => script.until === "chat");
    if (waiting.length > 0) loadOnChatOpen(() => waiting.forEach((script) => inject(script, nonce)));
    const withPage = scripts.filter((script) => !script.until);
    if (withPage.length === 0) return;

    let done = false;
    const events = ["pointerdown", "keydown", "scroll", "touchstart"] as const;
    let timer: number | undefined;

    const start = () => {
      if (done) return;
      done = true;
      events.forEach((e) => window.removeEventListener(e, start));
      window.clearTimeout(timer);
      withPage.forEach((script) => inject(script, nonce));
    };

    events.forEach((e) => window.addEventListener(e, start, { once: true, passive: true }));

    const arm = () => {
      timer = window.setTimeout(() => {
        if ("requestIdleCallback" in window) {
          window.requestIdleCallback(start, { timeout: 2000 });
        } else {
          start();
        }
      }, FALLBACK_DELAY_MS);
    };
    if (document.readyState === "complete") arm();
    else window.addEventListener("load", arm, { once: true });

    return () => {
      events.forEach((e) => window.removeEventListener(e, start));
      window.removeEventListener("load", arm);
      window.clearTimeout(timer);
    };
    // The list is built on the server and never changes for a mounted layout.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}
