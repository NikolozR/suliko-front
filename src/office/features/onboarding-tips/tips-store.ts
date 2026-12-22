"use client";
// Owned by suliko-front: apart from the provider so that the one top bar, which
// is above Office's screens and on Translate's too, can ask about tips without
// loading Joyride there.

import { create } from "zustand";

export interface TipsState {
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

export const NO_TIPS: TipsState = {
  enabled: false,
  unseen: 0,
  anySeen: false,
  seenCount: 0,
  total: 0,
  tourRunning: false,
  startTour: () => {},
  replay: () => {},
};

/** Written by TipsProvider while one of Office's screens is showing. */
export const useTips = create<TipsState>(() => NO_TIPS);
