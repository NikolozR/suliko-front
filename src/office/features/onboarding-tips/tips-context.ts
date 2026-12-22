"use client";
// Owned by suliko-front: apart from the provider so that the one top bar, which
// is on Translate's screens too, can ask about tips without loading Joyride there.

import { createContext, useContext } from "react";

export interface TipsContextValue {
  enabled: boolean;
  /** Tips still to see (on any page). */
  unseen: number;
  /** At least one tip was dismissed, so "replay tips" has something to do. */
  anySeen: boolean;
  /** How many tips are dismissed, for the "2 of 8" counter. */
  seenCount: number;
  /** How many tips this account can ever see (its plan and permissions decide). */
  total: number;
  tourRunning: boolean;
  startTour: () => void;
  replay: () => void;
}

export const TipsContext = createContext<TipsContextValue>({
  enabled: false,
  unseen: 0,
  anySeen: false,
  seenCount: 0,
  total: 0,
  tourRunning: false,
  startTour: () => {},
  replay: () => {},
});

export const useTips = () => useContext(TipsContext);
