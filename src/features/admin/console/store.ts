"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { create } from "zustand";

import { INTERNAL_COOKIE } from "./constants";


interface ConsoleState {
  /** The user whose drawer is open. */
  userId: string | null;
  openUser: (id: string) => void;
  closeUser: () => void;
  paletteOpen: boolean;
  setPalette: (open: boolean) => void;
  /** Bumped by Refresh and by any change: every view reads again. */
  tick: number;
  /** When the views last read the API. */
  readAt: number;
  refresh: () => void;
  /** Read again what was invalidated, keeping the rest on screen. */
  bump: () => void;
  markRead: () => void;
}

export const useConsole = create<ConsoleState>((set) => ({
  userId: null,
  openUser: (id) => set({ userId: id }),
  closeUser: () => set({ userId: null }),
  paletteOpen: false,
  setPalette: (open) => set({ paletteOpen: open }),
  tick: 0,
  readAt: Date.now(),
  refresh: () => {
    cache.clear();
    set((s) => ({ tick: s.tick + 1 }));
  },
  bump: () => set((s) => ({ tick: s.tick + 1 })),
  markRead: () => set({ readAt: Date.now() }),
}));

/**
 * Whether team and test accounts are counted in. The server reads the cookie
 * and the console shell provides it; changing it sets the cookie and refreshes.
 */
export const InternalContext = createContext(false);
export const useInternal = () => useContext(InternalContext);

export function setInternalCookie(value: boolean) {
  document.cookie = `${INTERNAL_COOKIE}=${value ? 1 : 0}; path=/; max-age=31536000; samesite=lax`;
}

/** What the console has read, by key. Going back to a screen shows it at once while it reads again. */
const cache = new Map<string, unknown>();

/** Forget everything whose key starts with one of these, e.g. after a user was changed. */
export function invalidate(...prefixes: string[]) {
  for (const key of Array.from(cache.keys())) {
    if (prefixes.some((p) => key.startsWith(p))) cache.delete(key);
  }
}

export interface Query<T> {
  data: T | undefined;
  error: Error | null;
  /** Reading, with nothing to show yet. */
  loading: boolean;
  /** Reading again, with the last answer on screen. */
  refreshing: boolean;
}

/**
 * Read `key` with `load`: the cached answer at once (or `initial`, from the
 * server), then the fresh one. Reads again when the key changes and on Refresh.
 */
export function useAdminQuery<T>(key: string | null, load: () => Promise<T>, initial?: T): Query<T> {
  const tick = useConsole((s) => s.tick);
  const markRead = useConsole((s) => s.markRead);
  const seeded = useRef(false);
  if (!seeded.current && key && initial !== undefined && !cache.has(key)) cache.set(key, initial);
  seeded.current = true;

  const [state, setState] = useState<Query<T>>(() => {
    const hit = key ? (cache.get(key) as T | undefined) : undefined;
    return { data: hit, error: null, loading: key !== null && hit === undefined, refreshing: false };
  });
  const loadRef = useRef(load);
  loadRef.current = load;
  // The server's answer is fresh: no second read on the first render.
  const skipFirst = useRef(initial !== undefined);

  useEffect(() => {
    if (!key) return;
    let alive = true;
    const hit = cache.get(key) as T | undefined;
    if (skipFirst.current) {
      skipFirst.current = false;
      setState({ data: hit, error: null, loading: false, refreshing: false });
      return;
    }
    setState({ data: hit, error: null, loading: hit === undefined, refreshing: hit !== undefined });
    loadRef.current().then(
      (data) => {
        cache.set(key, data);
        if (alive) setState({ data, error: null, loading: false, refreshing: false });
        markRead();
      },
      (error: Error) => {
        if (alive) setState({ data: hit, error, loading: false, refreshing: false });
      },
    );
    return () => {
      alive = false;
    };
  }, [key, tick, markRead]);

  return state;
}

/** The time, ticking every `ms`; null on the server and the first render, so both render the same. */
export function useNow(ms = 30_000): number | null {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(timer);
  }, [ms]);
  return now;
}

/** `value`, but only once it has stopped changing for `ms`. */
export function useDebounced<T>(value: T, ms: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return settled;
}
