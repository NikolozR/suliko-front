"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Counts every `[data-to]` number inside it up from 0 the first time it scrolls
 * into view. The server renders the final numbers, so without JS, or with
 * reduced motion, they simply show as they are.
 */
export default function LandingCountUp({ children, className, id }: { children: ReactNode; className?: string; id?: string }) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const els = Array.from(root.querySelectorAll<HTMLElement>("[data-to]"));
    // Already on screen (a #pricing link, a restored scroll): leave the numbers alone.
    const r = root.getBoundingClientRect();
    if (r.top < window.innerHeight && r.bottom > 0) return;
    els.forEach((e) => (e.textContent = "0"));

    let raf = 0;
    const run = () => {
      const t0 = performance.now();
      const D = 1400;
      const ease = (x: number) => 1 - Math.pow(1 - x, 3);
      const tick = (now: number) => {
        const k = Math.min(1, (now - t0) / D);
        els.forEach((e) => (e.textContent = String(Math.round(ease(k) * Number(e.dataset.to)))));
        if (k < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((x) => x.isIntersecting)) {
          io.disconnect();
          run();
        }
      },
      { threshold: 0.2 }
    );
    io.observe(root);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
      els.forEach((e) => (e.textContent = e.dataset.to ?? e.textContent));
    };
  }, []);

  return (
    <section ref={ref} className={className} id={id}>
      {children}
    </section>
  );
}
