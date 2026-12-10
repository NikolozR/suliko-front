"use client";

import { useEffect } from "react";

/**
 * Page-wide effects for the landing, run once: `.rv` blocks fade up as they
 * enter the viewport, and `video.lv` loops play only while on screen (never
 * with reduced motion). It marks the root with `.fx` before hiding anything,
 * so without JS every block is simply visible.
 */
export default function LandingFx({ rootId }: { rootId: string }) {
  useEffect(() => {
    const root = document.getElementById(rootId);
    if (!root) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const vh = window.innerHeight;
    const blocks = Array.from(root.querySelectorAll<HTMLElement>(".rv"));
    // Anything already on screen stays put; only what is below the fold animates in.
    blocks.forEach((el) => {
      if (el.getBoundingClientRect().top < vh) el.classList.add("in");
    });
    root.classList.add("fx");
    const ioR = new IntersectionObserver(
      (entries) => {
        for (const e of entries)
          if (e.isIntersecting) {
            e.target.classList.add("in");
            ioR.unobserve(e.target);
          }
      },
      { threshold: 0.12 }
    );
    blocks.forEach((el) => !el.classList.contains("in") && ioR.observe(el));

    const ioV = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const v = e.target as HTMLVideoElement;
          if (e.isIntersecting && !reduce) v.play().catch(() => {});
          else v.pause();
        }
      },
      { threshold: 0.25 }
    );
    root.querySelectorAll<HTMLVideoElement>("video.lv").forEach((v) => ioV.observe(v));

    return () => {
      ioR.disconnect();
      ioV.disconnect();
    };
  }, [rootId]);

  return null;
}
