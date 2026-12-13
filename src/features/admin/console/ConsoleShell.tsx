"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { cn } from "@office/shared/lib/utils";

import { CommandPalette } from "./CommandPalette";
import { InternalContext, setInternalCookie, useConsole, useNow } from "./store";
import { ENTRIES, GROUPS, isCurrent, visible, type ConsoleAccess, type Entry } from "./nav";
import { UserDrawer } from "./UserDrawer";

/** Tables become label/value cards on a phone, so every column stays readable. */
const STACK_CSS =
  "@media (max-width:600px){.console-stack thead{display:none}.console-stack tr{display:grid;padding-block:8px}.console-stack td{display:flex;gap:10px;padding:3px 12px!important;text-align:left!important;border:0}.console-stack td[data-label]::before{content:attr(data-label);flex:0 0 7.5em;color:var(--muted-foreground)}}";

const KBD = "border-border bg-muted rounded border px-1.5 py-px font-sans text-[12px] font-semibold";

/** A typing place: letters there are text, not shortcuts. */
const typing = (el: Element | null) =>
  !!el?.closest("input, textarea, select, [contenteditable=''], [contenteditable='true']");

function Fresh() {
  const readAt = useConsole((s) => s.readAt);
  const refresh = useConsole((s) => s.refresh);
  const router = useRouter();
  const now = useNow(5000);
  const s = now === null ? 0 : Math.max(0, Math.round((now - readAt) / 1000));
  const text = now === null ? "" : s < 10 ? "Updated just now" : s < 60 ? `Updated ${s} s ago` : `Updated ${Math.floor(s / 60)} min ago`;
  return (
    <div className="text-muted-foreground ml-auto flex items-center gap-2 text-[13.5px]">
      <span className="size-2 rounded-full bg-emerald-500" aria-hidden="true" />
      <span className="hidden sm:inline" aria-live="off">{text}</span>
      <button
        type="button"
        onClick={() => {
          refresh();
          router.refresh();
        }}
        className="border-border hover:bg-accent grid size-9 place-items-center rounded-md border pointer-coarse:size-11"
        aria-label="Read everything again"
        title="Read everything again"
      >
        ↻
      </button>
    </div>
  );
}

/**
 * The one admin console around every admin screen, whichever part of the app
 * serves it: the sections on the left, search and the "our accounts" switch on
 * top, the user drawer and Ctrl K over everything.
 */
export function ConsoleShell({
  locale,
  zone,
  access,
  internal,
  labels,
  children,
}: {
  locale: string;
  /** Which part of the app renders this: Office's screens cannot be reached by a client navigation. */
  zone: "main" | "office";
  access: ConsoleAccess;
  internal: boolean;
  labels: Record<string, string>;
  children: ReactNode;
}) {
  const pathname = usePathname() ?? "";
  const router = useRouter();
  const path = pathname.replace(new RegExp(`^(/app)?/${locale}(?=/|$)`), "") || "/";
  const setPalette = useConsole((s) => s.setPalette);
  const refresh = useConsole((s) => s.refresh);
  const chord = useRef(0);
  const [navOpen, setNavOpen] = useState(false);

  const go = (entry: Entry) => {
    const href = `/${locale}${entry.href}`;
    if (zone === "office" || entry.office) window.location.assign(href);
    else router.push(href);
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      // Ctrl K is the console's search here, not the site's.
      if ((event.ctrlKey || event.metaKey) && !event.altKey && event.code === "KeyK") {
        event.preventDefault();
        event.stopImmediatePropagation();
        setPalette(!useConsole.getState().paletteOpen);
        return;
      }
      if (event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return;
      if (typing(document.activeElement) || document.querySelector("[role='dialog'][data-state='open']")) return;

      // J and K move through a list, Enter opens the row (physical keys: they work with the Georgian layout).
      const row = (document.activeElement as HTMLElement | null)?.closest<HTMLElement>("[data-row]");
      const down = event.code === "KeyJ" || (row && event.key === "ArrowDown");
      const up = event.code === "KeyK" || (row && event.key === "ArrowUp");
      if (down || up) {
        const rows = Array.from(document.querySelectorAll<HTMLElement>("[data-console-main] [data-row]"));
        if (rows.length === 0) return;
        const at = row ? rows.indexOf(row) : -1;
        const next = down ? Math.min(rows.length - 1, at + 1) : Math.max(0, at - 1);
        rows[next]?.focus();
        event.preventDefault();
        return;
      }
      if (event.key === "Enter" && row) {
        row.click();
        event.preventDefault();
        return;
      }
      if (event.code === "KeyG") {
        chord.current = Date.now();
        return;
      }
      if (Date.now() - chord.current < 900) {
        const entry = ENTRIES.find((e) => e.chord && `Key${e.chord.toUpperCase()}` === event.code && visible(e, access));
        chord.current = 0;
        if (entry) {
          event.preventDefault();
          go(entry);
        }
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [access, locale, zone]);

  const nav = GROUPS.map((group) => {
    const items = ENTRIES.filter((e) => e.group === group.id && visible(e, access));
    if (items.length === 0) return null;
    return (
      <div key={group.id} className="min-w-0">
        {group.label && <h2 className="text-muted-foreground mt-4 mb-1 px-2.5 text-[13px] font-medium">{labels[group.label] ?? group.label}</h2>}
        <ul className="space-y-0.5">
          {items.map((entry) => {
            const current = isCurrent(entry, path);
            const className = cn(
              "flex h-9 items-center rounded-md px-2.5 text-[14.5px] pointer-coarse:h-11",
              current ? "bg-suliko-default-color font-semibold text-white" : "hover:bg-accent text-foreground",
            );
            const href = `/${locale}${entry.href}`;
            return (
              <li key={entry.key}>
                {zone === "main" && !entry.office ? (
                  <Link href={href} aria-current={current ? "page" : undefined} className={className} onClick={() => setNavOpen(false)}>
                    {labels[entry.key] ?? entry.key}
                  </Link>
                ) : (
                  <a href={href} aria-current={current ? "page" : undefined} className={className}>
                    {labels[entry.key] ?? entry.key}
                  </a>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    );
  });

  if (!access.translate && !access.office) return <>{children}</>;

  return (
    <InternalContext.Provider value={internal}>
      <style>{STACK_CSS}</style>
      <div className={cn("grid min-h-[calc(100dvh-3.5rem)] grid-cols-1 xl:grid-cols-[13.5rem_minmax(0,1fr)]", zone === "office" && "-mx-4 -my-6 md:-mx-6")}>
        <nav
          aria-label={labels.nav ?? "Admin sections"}
          className={cn(
            "border-border xl:sticky xl:top-14 xl:block xl:h-[calc(100dvh-3.5rem)] xl:overflow-auto xl:border-r xl:px-2 xl:py-3",
            navOpen ? "block border-b px-3 pb-3" : "hidden",
          )}
        >
          {nav}
          <p className="text-muted-foreground mt-6 hidden px-2.5 text-[13px] leading-relaxed xl:block">
            <kbd className={KBD}>Ctrl K</kbd> search
            <br />
            <kbd className={KBD}>J</kbd> <kbd className={KBD}>K</kbd> move, <kbd className={KBD}>Enter</kbd> open
            <br />
            <kbd className={KBD}>G</kbd> then <kbd className={KBD}>U</kbd> users, <kbd className={KBD}>P</kbd> payments
          </p>
        </nav>
        <div className="min-w-0">
          <div className="bg-background/95 border-border z-10 md:sticky md:top-14 flex flex-wrap items-center gap-3 border-b px-4 py-2.5 backdrop-blur md:px-6">
            <button
              type="button"
              className="border-border hover:bg-accent grid size-9 place-items-center rounded-md border xl:hidden pointer-coarse:size-11"
              aria-label={labels.nav ?? "Admin sections"}
              aria-expanded={navOpen}
              onClick={() => setNavOpen((v) => !v)}
            >
              ☰
            </button>
            <button
              type="button"
              onClick={() => setPalette(true)}
              className="border-border bg-muted/50 text-muted-foreground hover:border-foreground/30 flex h-10 min-w-0 flex-[1_1_260px] items-center gap-2.5 rounded-lg border px-3 text-left text-[14.5px] md:max-w-xl"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
              <span className="min-w-0 flex-1 truncate">{labels.search ?? "Search phone, name, email, order id, bureau"}</span>
              <kbd className={`${KBD} hidden sm:inline`}>Ctrl K</kbd>
            </button>
            {access.translate && (
              <label className="text-muted-foreground flex cursor-pointer items-center gap-2 text-[13.5px] select-none" title="Team and test accounts">
                <input
                  type="checkbox"
                  checked={internal}
                  onChange={(event) => {
                    setInternalCookie(event.target.checked);
                    refresh();
                    router.refresh();
                  }}
                  className="accent-suliko-default-color size-4"
                />
                {labels.includeOurs ?? "Include our accounts"}
              </label>
            )}
            <Fresh />
          </div>
          <div data-console-main className="@container px-4 py-5 md:px-6">
            {children}
          </div>
        </div>
      </div>
      <CommandPalette locale={locale} zone={zone} access={access} labels={labels} />
      {access.translate && <UserDrawer />}
    </InternalContext.Provider>
  );
}
