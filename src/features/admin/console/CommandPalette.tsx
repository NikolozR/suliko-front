"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import { cn } from "@office/shared/lib/utils";

import { adminApi, type SearchResult } from "./api";
import { money, status } from "./format";
import { ENTRIES, visible, type ConsoleAccess } from "./nav";
import { useConsole, useDebounced } from "./store";

interface Bureau {
  id: number;
  display_name: string;
  status: string;
  orders: number;
}

interface Item {
  group: string;
  label: string;
  hint: string;
  run: () => void;
}

/**
 * Ctrl K: people by name, phone, email or id, payments by order id, bureaus
 * by name, and the console's sections and common views.
 */
export function CommandPalette({
  locale,
  zone,
  access,
  labels,
}: {
  locale: string;
  zone: "main" | "office";
  access: ConsoleAccess;
  labels: Record<string, string>;
}) {
  const open = useConsole((s) => s.paletteOpen);
  const setOpen = useConsole((s) => s.setPalette);
  const openUser = useConsole((s) => s.openUser);
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(0);
  const [found, setFound] = useState<SearchResult | null>(null);
  const [bureaus, setBureaus] = useState<Bureau[]>([]);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const settled = useDebounced(query.trim(), 160);
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setFound(null);
      setBureaus([]);
      setError(null);
    }
  }, [open]);

  useEffect(() => {
    if (settled.length < 2) {
      setFound(null);
      setBureaus([]);
      return;
    }
    let alive = true;
    setSearching(true);
    setError(null);
    const people = access.translate ? adminApi.search(settled) : Promise.resolve(null);
    const offices = access.office
      ? fetch(`/api/admin/bureaus?q=${encodeURIComponent(settled)}`, { cache: "no-store" })
          .then((r) => (r.ok ? (r.json() as Promise<{ items: Bureau[] }>) : { items: [] }))
          .then((r) => r.items)
          .catch(() => [] as Bureau[])
      : Promise.resolve([] as Bureau[]);
    Promise.allSettled([people, offices]).then(([p, o]) => {
      if (!alive) return;
      setSearching(false);
      if (p.status === "fulfilled") setFound(p.value);
      else setError(p.reason instanceof Error ? p.reason.message : "Search failed");
      setBureaus(o.status === "fulfilled" ? o.value : []);
      setSelected(0);
    });
    return () => {
      alive = false;
    };
  }, [settled, access.translate, access.office]);

  const goHref = (href: string, office = false) => {
    setOpen(false);
    const full = `/${locale}${href}`;
    if (zone === "office" || office) window.location.assign(full);
    else router.push(full);
  };

  const items = useMemo<Item[]>(() => {
    const q = query.trim().toLowerCase();
    const out: Item[] = [];
    for (const u of found?.users ?? []) {
      const name = [u.firstName, u.lastName].filter(Boolean).join(" ") || u.userName;
      out.push({
        group: "People",
        label: name,
        hint: u.phoneNumber || u.email || u.userName,
        run: () => {
          setOpen(false);
          openUser(u.id);
        },
      });
    }
    for (const b of bureaus) {
      out.push({
        group: "Bureaus",
        label: b.display_name,
        hint: `${status(b.status)[0]}, ${b.orders} orders`,
        run: () => goHref(`/admin/workspaces/tenants/${b.id}`, true),
      });
    }
    for (const p of found?.payments ?? []) {
      out.push({
        group: "Payments",
        label: `${p.orderId} · ${money(p.amount, p.currency)}`,
        hint: `${status(p.status)[0]}${p.userName ? `, ${p.userName}` : ""}`,
        run: () => {
          setOpen(false);
          if (p.userId) openUser(p.userId);
        },
      });
    }
    const actions: Item[] = [];
    if (access.translate) {
      actions.push(
        { group: "Views", label: "Declined payments", hint: "Payments", run: () => goHref("/admin/revenue?status=failed") },
        { group: "Views", label: "Failed translations", hint: "Translations", run: () => goHref("/admin/translations?status=failed") },
        { group: "Views", label: "Paying users with no pages left", hint: "Users", run: () => goHref("/admin/users?filter=empty") },
        { group: "Views", label: "New users this week", hint: "Users", run: () => goHref("/admin/users?filter=new") },
      );
    }
    const pages = ENTRIES.filter((e) => visible(e, access)).map<Item>((e) => ({
      group: "Go to",
      label: labels[e.key] ?? e.key,
      hint: "Section",
      run: () => goHref(e.href, e.office),
    }));
    const match = (i: Item) => !q || i.label.toLowerCase().includes(q) || i.hint.toLowerCase().includes(q);
    return [...out, ...actions.filter((a) => q && match(a)), ...pages.filter(match)];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [found, bureaus, query, access, labels]);

  useEffect(() => {
    listRef.current?.querySelector("[aria-selected='true']")?.scrollIntoView({ block: "nearest" });
  }, [selected]);

  let lastGroup = "";
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-black/35" />
        <Dialog.Content
          className="bg-card border-border fixed top-[10vh] left-1/2 z-[61] w-[min(640px,calc(100%-24px))] -translate-x-1/2 overflow-hidden rounded-xl border shadow-2xl"
          aria-describedby={undefined}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            (event.currentTarget as HTMLElement).querySelector("input")?.focus();
          }}
        >
          <Dialog.Title className="sr-only">Search the admin console</Dialog.Title>
          <input
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setSelected(0);
            }}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown") {
                setSelected((i) => Math.min(items.length - 1, i + 1));
                event.preventDefault();
              } else if (event.key === "ArrowUp") {
                setSelected((i) => Math.max(0, i - 1));
                event.preventDefault();
              } else if (event.key === "Enter") {
                items[selected]?.run();
                event.preventDefault();
              }
            }}
            placeholder="Phone, name, email, order id, bureau or a section"
            aria-label="Search"
            role="combobox"
            aria-expanded="true"
            aria-controls="console-search-results"
            aria-activedescendant={items[selected] ? `console-search-${selected}` : undefined}
            autoComplete="off"
            className="border-border w-full border-b bg-transparent px-4 py-3.5 text-[17px] outline-none"
          />
          <ul ref={listRef} id="console-search-results" role="listbox" className="max-h-[min(60vh,440px)] overflow-auto p-1.5">
            {items.map((item, index) => {
              const head = item.group !== lastGroup ? item.group : null;
              lastGroup = item.group;
              return (
                <li key={`${item.group}-${index}`} role="presentation">
                  {head && <div className="text-muted-foreground px-3 pt-2 pb-1 text-[13px] font-medium">{head}</div>}
                  {/* Keys go to the search box (aria-activedescendant); the option is clicked or chosen with Enter there. */}
                  {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events */}
                  <div
                    tabIndex={-1}
                    id={`console-search-${index}`}
                    role="option"
                    aria-selected={index === selected}
                    onMouseMove={() => setSelected(index)}
                    onClick={() => item.run()}
                    className={cn(
                      "flex cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-[14.5px]",
                      index === selected && "bg-suliko-default-color/10",
                    )}
                  >
                    <span className="min-w-0 flex-1 truncate">{item.label}</span>
                    <span className="text-muted-foreground max-w-[45%] truncate text-[13px]">{item.hint}</span>
                  </div>
                </li>
              );
            })}
            {items.length === 0 && (
              <li className="text-muted-foreground px-3 py-6 text-center text-sm">
                {searching ? "Searching…" : "Nothing found. Try a phone number, a name or an order id."}
              </li>
            )}
          </ul>
          <div className="border-border text-muted-foreground flex flex-wrap gap-4 border-t px-4 py-2 text-[13px]">
            <span>↑ ↓ move</span>
            <span>Enter open</span>
            <span>Esc close</span>
            {searching && <span className="ml-auto">Searching…</span>}
            {error && <span className="text-destructive ml-auto">{error}</span>}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
