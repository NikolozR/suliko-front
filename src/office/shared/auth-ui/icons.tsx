// Moved from Suliko Office (app.suliko.ge) by scripts/sync-office.mjs. Edit it
// here: app.suliko.ge's copy is frozen.
import type { ReactNode } from "react";

const p = { fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const wrap = (size: number, children: ReactNode) => (
  <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden focusable="false">{children}</svg>
);

export const IconInfo = ({ size = 18 }: { size?: number }) =>
  wrap(size, <><circle cx="10" cy="10" r="8" {...p} /><path d="M10 9v5M10 6.2v.1" {...p} strokeWidth={1.9} /></>);
export const IconOk = ({ size = 18 }: { size?: number }) =>
  wrap(size, <><circle cx="10" cy="10" r="8" {...p} /><path d="M6.5 10.3l2.4 2.4 4.6-5" {...p} strokeWidth={1.9} /></>);
export const IconWarn = ({ size = 18 }: { size?: number }) =>
  wrap(size, <><path d="M10 2.8l7.4 13H2.6z" {...p} /><path d="M10 8v4M10 14.2v.1" {...p} strokeWidth={1.9} /></>);
export const IconErr = ({ size = 18 }: { size?: number }) =>
  wrap(size, <><circle cx="10" cy="10" r="8" {...p} /><path d="M7.2 7.2l5.6 5.6M12.8 7.2l-5.6 5.6" {...p} strokeWidth={1.9} /></>);
export const IconClock = ({ size = 18 }: { size?: number }) =>
  wrap(size, <><circle cx="10" cy="10" r="8" {...p} /><path d="M10 6v4.2l2.6 1.6" {...p} /></>);
export const IconMail = ({ size = 18 }: { size?: number }) =>
  wrap(size, <><rect x="2.5" y="4.5" width="15" height="11" rx="2.5" {...p} /><path d="M3 6l7 5 7-5" {...p} /></>);
