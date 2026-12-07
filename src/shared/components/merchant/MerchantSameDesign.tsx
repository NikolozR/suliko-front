"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useTranslations } from "next-intl";
import { Check, Columns2, PenLine, ImageIcon } from "lucide-react";
import MerchantReveal from "./MerchantReveal";

/**
 * "Same design" showcase: a designed Georgian flyer gets translated by a scan line
 * that sweeps down it, every text block turning into English while the photos,
 * colours and layout stay put. Ping-pongs (KA to EN, then back) so the loop never
 * jumps. Built in HTML/CSS rather than as a video so the type stays sharp at any
 * size and the copy around it is localized.
 *
 * One rAF loop writes a single CSS variable (--y, the scan line's position in
 * flyer pixels); every text block derives its own Georgian/English crossfade from
 * it in CSS, so React only re-renders when the stage changes (a few times a loop).
 * The loop runs only while the section is on screen and not at all for
 * prefers-reduced-motion, which gets the finished English flyer instead.
 */

const W = 589;
const H = 776;
const BAND = 38; // px of flyer over which a block cross-fades once the line reaches it

/** The demo flyer's copy. Demo content, not UI strings, so it lives here rather than in messages. */
type Block = {
  top: number;
  left: number;
  width: number;
  size: number;
  ka: string;
  en: string;
  weight?: number;
  color?: string;
  lh?: number;
  align?: "left" | "right" | "center";
  z?: number;
};

const BLOCKS: Block[] = [
  { top: 12, left: 39, width: 200, size: 14, weight: 700, color: "#fff", ka: "ლურჯი გზა", en: "Blue Road", z: 2 },
  { top: 14, left: 340, width: 210, size: 10.5, color: "#d7eef0", align: "right", ka: "ტურები საქართველოში", en: "Tours in Georgia", z: 2 },
  { top: 272, left: 62, width: 320, size: 25, weight: 800, color: "#fff", ka: "კახეთის ღვინის ტური", en: "Kakheti Wine Tour", z: 3 },
  { top: 312, left: 62, width: 300, size: 11, lh: 15, color: "#ffe9df", ka: "ვენახები, ქვევრის ღვინო და ქართული სუფრა ერთ მოგზაურობაში", en: "Vineyards, qvevri wine and a Georgian feast in one journey", z: 3 },
  { top: 503, left: 39, width: 240, size: 13, weight: 800, ka: "ქვევრის ღვინო", en: "Qvevri wine" },
  { top: 503, left: 306, width: 240, size: 13, weight: 800, ka: "სიყვარულის ქალაქი", en: "City of Love" },
  { top: 526, left: 39, width: 225, size: 9.5, lh: 14, color: "#26383c", ka: "გასინჯე ღვინო, რომელსაც რვა ათასი წლის ისტორია აქვს და ნახე, როგორ მზადდება ის მარანში.", en: "Taste a wine with an eight-thousand-year tradition and see how it is made in the cellar." },
  { top: 526, left: 306, width: 225, size: 9.5, lh: 14, color: "#26383c", ka: "გაისეირნე ძველ ქუჩებში, აუყევი გალავანს და ალაზნის ველს ზემოდან გადახედე.", en: "Stroll the old streets, climb the town walls and look down over the Alazani Valley." },
  { top: 585, left: 39, width: 250, size: 12, weight: 800, color: "#e8603c", ka: "ტურის პროგრამა", en: "Tour programme" },
  { top: 613, left: 48, width: 60, size: 9.5, weight: 800, ka: "დღე 1", en: "Day 1" },
  { top: 638, left: 48, width: 60, size: 9.5, weight: 800, ka: "დღე 2", en: "Day 2" },
  { top: 663, left: 48, width: 60, size: 9.5, weight: 800, ka: "დღე 3", en: "Day 3" },
  { top: 613, left: 110, width: 430, size: 9.5, ka: "გასვლა თბილისიდან, სადილი ვენახში და პირველი დეგუსტაცია", en: "Depart from Tbilisi, lunch in a vineyard and the first tasting" },
  { top: 638, left: 110, width: 430, size: 9.5, ka: "მარნის დათვალიერება, ქვევრის ღვინის მასტერკლასი, მწვადი", en: "Winery visit, qvevri wine masterclass, mtsvadi barbecue" },
  { top: 663, left: 110, width: 430, size: 9.5, ka: "ძველი ქალაქი, ხელნაკეთი ნივთების ბაზარი, დაბრუნება თბილისში", en: "Old town, handicraft market, return to Tbilisi" },
  { top: 734, left: 58, width: 200, size: 10, color: "#cfe6e8", ka: "ფასი ერთ ადამიანზე", en: "Price per person" },
  { top: 746, left: 58, width: 120, size: 22, weight: 800, color: "#f3c93d", ka: "450 ₾", en: "450 ₾" },
  { top: 740, left: 330, width: 200, size: 9, lh: 13, color: "#cfe6e8", ka: "ფასში შედის ტრანსპორტი, სასტუმრო, დეგუსტაცია და გიდი", en: "Price includes transport, hotel, tastings and a guide" },
];

// Corner brackets that flash round the photos once the translation lands.
const FRAMES = [
  { left: 36, top: 379, w: 251, h: 118 },
  { left: 303, top: 379, w: 250, h: 118 },
  { left: 0, top: 42, w: 589, h: 274 },
];

// Timeline in seconds. Down: KA to EN. Up: EN back to KA, so the loop never jumps.
const T_IDLE = 0.9;
const T_DOWN = 2.4;
const T_HOLD = 3.1;
const T_UP = 1.8;
const T_REST = 1.1;
const CYCLE = T_IDLE + T_DOWN + T_HOLD + T_UP + T_REST;
const Y_MIN = -12;
const Y_MAX = H - 20;

const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

type Stage = "ka" | "scanDown" | "en" | "scanUp";

function stageAt(t: number): Stage {
  if (t < T_IDLE) return "ka";
  if (t < T_IDLE + T_DOWN) return "scanDown";
  if (t < T_IDLE + T_DOWN + T_HOLD) return "en";
  if (t < T_IDLE + T_DOWN + T_HOLD + T_UP) return "scanUp";
  return "ka";
}

function yAt(t: number): number {
  const down0 = T_IDLE;
  const hold0 = down0 + T_DOWN;
  const up0 = hold0 + T_HOLD;
  if (t < down0) return Y_MIN;
  if (t < hold0) return Y_MIN + (Y_MAX - Y_MIN) * easeInOut((t - down0) / T_DOWN);
  if (t < up0) return Y_MAX;
  if (t < up0 + T_UP) return Y_MAX - (Y_MAX - Y_MIN) * easeInOut((t - up0) / T_UP);
  return Y_MIN;
}

const enOpacity = (top: number) => `clamp(0, calc((var(--y) - ${top}) / ${BAND}), 1)`;

function Pair({ b }: { b: Block }) {
  const base: CSSProperties = {
    position: "absolute",
    left: 0,
    top: 0,
    width: "100%",
  };
  return (
    <div
      style={{
        position: "absolute",
        top: b.top,
        left: b.left,
        width: b.width,
        fontSize: b.size,
        fontWeight: b.weight ?? 400,
        color: b.color ?? "#0e4f57",
        lineHeight: b.lh ? `${b.lh}px` : 1.25,
        textAlign: b.align ?? "left",
        zIndex: b.z ?? 1,
      }}
    >
      <span style={{ ...base, opacity: `calc(1 - ${enOpacity(b.top)})` }}>{b.ka}</span>
      <span style={{ ...base, opacity: enOpacity(b.top) }}>{b.en}</span>
      {/* Reserves the block's height from the longer line so nothing collapses. */}
      <span aria-hidden className="invisible block">
        {b.ka.length > b.en.length ? b.ka : b.en}
      </span>
    </div>
  );
}

function Flyer() {
  return (
    <div
      className="absolute left-0 top-0 origin-top-left overflow-hidden bg-[#f6f3ee]"
      style={{ width: W, height: H, transform: "scale(var(--s))" }}
    >
      {/* header */}
      <div className="absolute left-0 top-0 h-[42px] w-full bg-[#12606a]" />
      {/* hero photo */}
      <Image
        src="/merchant/same-design/hero.jpg"
        alt=""
        width={1178}
        height={548}
        priority={false}
        className="absolute left-0 top-[42px] h-[274px] w-[589px] max-w-none object-cover"
      />
      {/* days badge */}
      <div className="absolute z-[2] flex h-[84px] w-[84px] flex-col items-center justify-center rounded-full bg-[#f3c93d] text-[#14343b]" style={{ left: 465, top: 69 }}>
        <span className="text-[21px] font-extrabold leading-none">3</span>
        <span className="relative mt-[3px] block h-[11px] w-full text-center text-[9px] font-bold leading-[11px]">
          <span className="absolute inset-0" style={{ opacity: `calc(1 - ${enOpacity(108)})` }}>დღე</span>
          <span className="absolute inset-0" style={{ opacity: enOpacity(108) }}>days</span>
        </span>
      </div>
      {/* title card */}
      <div className="absolute z-[2] rounded-md bg-[#e8603c] shadow-[0_6px_14px_rgba(0,0,0,.18)]" style={{ left: 39, top: 258, width: 359, height: 104 }} />
      {/* photos */}
      <Image src="/merchant/same-design/p1.jpg" alt="" width={490} height={224} className="absolute h-[112px] w-[245px] max-w-none rounded-md object-cover" style={{ left: 39, top: 382 }} />
      <Image src="/merchant/same-design/p2.jpg" alt="" width={488} height={224} className="absolute h-[112px] w-[244px] max-w-none rounded-md object-cover" style={{ left: 306, top: 382 }} />
      {/* programme rows */}
      {[608, 633, 658].map((y) => (
        <div key={y} className="absolute h-6 bg-[#dce9ec]" style={{ left: 39, top: y, width: 511 }} />
      ))}
      {/* price card */}
      <div className="absolute rounded-md bg-[#12606a]" style={{ left: 39, top: 726, width: 511, height: 60 }} />
      {BLOCKS.map((b, i) => (
        <Pair key={i} b={b} />
      ))}
      {/* corner brackets, flashed once the translation lands */}
      {FRAMES.map((f, i) => (
        <div
          key={i}
          aria-hidden
          className="pointer-events-none absolute z-[4] transition-opacity duration-500"
          style={{ left: f.left, top: f.top, width: f.w, height: f.h, opacity: "var(--br, 0)" }}
        >
          {(["left-0 top-0 border-l-[3px] border-t-[3px]", "right-0 top-0 border-r-[3px] border-t-[3px]", "bottom-0 left-0 border-b-[3px] border-l-[3px]", "bottom-0 right-0 border-b-[3px] border-r-[3px]"] as const).map((c) => (
            <span key={c} className={`absolute h-3.5 w-3.5 border-[#5ec9e0] drop-shadow-[0_0_6px_#5ec9e0] ${c}`} />
          ))}
        </div>
      ))}
      {/* scan line */}
      <div
        aria-hidden
        className="pointer-events-none absolute left-0 z-[6] h-[3px] w-full bg-[#5ec9e0]"
        style={{
          top: "calc(var(--y) * 1px)",
          opacity: "var(--scan, 0)",
          boxShadow: "0 0 18px 6px rgba(94,201,224,.65), 0 -34px 60px 12px rgba(94,201,224,.2)",
        }}
      />
    </div>
  );
}

export default function MerchantSameDesign() {
  const t = useTranslations("Merchant.sameDesign");
  const rootRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const flyerBox = useRef<HTMLDivElement>(null);
  const [stage, setStage] = useState<Stage>("ka");

  // Scale the fixed-size flyer to its box.
  useEffect(() => {
    const box = flyerBox.current;
    const el = stageRef.current;
    if (!box || !el) return;
    const apply = () => el.style.setProperty("--s", String(box.clientWidth / W));
    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(box);
    return () => ro.disconnect();
  }, []);

  // The loop.
  useEffect(() => {
    const el = stageRef.current;
    const root = rootRef.current;
    if (!el || !root) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const set = (y: number, scan: number, br: number) => {
      el.style.setProperty("--y", y.toFixed(1));
      el.style.setProperty("--scan", String(scan));
      el.style.setProperty("--br", String(br));
    };

    if (reduced) {
      set(H + 40, 0, 0);
      setStage("en");
      return;
    }

    let raf = 0;
    let visible = false;
    let started = 0;
    let last: Stage = "ka";

    const frame = (now: number) => {
      if (!visible) return;
      if (!started) started = now;
      const tt = ((now - started) / 1000) % CYCLE;
      const st = stageAt(tt);
      const y = yAt(tt);
      const scanning = st === "scanDown" || st === "scanUp";
      // Brackets flash for ~0.9s right as the line reaches the bottom.
      const since = tt - (T_IDLE + T_DOWN);
      const br = st === "en" && since < 1.1 ? 1 : 0;
      set(y, scanning ? 1 : 0, br);
      if (st !== last) {
        last = st;
        setStage(st);
      }
      raf = requestAnimationFrame(frame);
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (visible) {
          started = 0;
          raf = requestAnimationFrame(frame);
        } else {
          cancelAnimationFrame(raf);
        }
      },
      { threshold: 0.25 }
    );
    io.observe(root);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, []);

  const toEnglish = stage !== "scanUp";
  const from = toEnglish ? t("langFrom") : t("langTo");
  const to = toEnglish ? t("langTo") : t("langFrom");
  const landed = stage === "en";

  return (
    <section
      ref={rootRef}
      id="same-design"
      className="relative isolate overflow-hidden bg-[#060b1f] py-24 text-white sm:py-32"
    >
      {/* backdrop: glow + the faint diagonal grid from the promo */}
      <div
        aria-hidden
        className="absolute inset-0 -z-10"
        style={{
          background:
            "radial-gradient(900px 520px at 72% 38%, rgba(94,201,224,.16), transparent 62%), radial-gradient(1100px 600px at 10% 0%, rgba(59,89,243,.22), transparent 60%)",
        }}
      />
      <div
        aria-hidden
        className="absolute inset-0 -z-10 opacity-60"
        style={{
          backgroundImage:
            "linear-gradient(115deg, transparent 49.8%, rgba(120,150,255,.09) 50%, transparent 50.3%), linear-gradient(65deg, transparent 49.8%, rgba(120,150,255,.09) 50%, transparent 50.3%)",
          backgroundSize: "340px 100%",
          maskImage: "linear-gradient(#000, transparent 92%)",
          WebkitMaskImage: "linear-gradient(#000, transparent 92%)",
        }}
      />

      <div className="mx-auto grid max-w-6xl items-center gap-14 px-5 sm:px-8 lg:grid-cols-[1fr_minmax(0,0.95fr)] lg:gap-20">
        {/* copy */}
        <MerchantReveal>
          <p className="text-[13px] font-semibold uppercase tracking-[0.14em] text-[#5ec9e0]">{t("eyebrow")}</p>
          <h2 className="mt-4 text-balance text-[clamp(2rem,4.6vw,3.6rem)] font-semibold leading-[1.08] tracking-[-0.02em]">
            {t("titleLead")} <span className="text-[#5ec9e0] [text-shadow:0_0_40px_rgba(94,201,224,.45)]">{t("titleAccent")}</span>
          </h2>
          <p className="mt-6 max-w-xl text-pretty text-[16.5px] leading-relaxed text-white/70">{t("body")}</p>
          <ul className="mt-8 space-y-4">
            {(
              [
                { icon: ImageIcon, key: "keep" },
                { icon: Columns2, key: "compare" },
                { icon: PenLine, key: "fix" },
              ] as const
            ).map(({ icon: Icon, key }) => (
              <li key={key} className="flex items-start gap-3.5 text-[15.5px] text-white/85">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#5ec9e0]/12 text-[#5ec9e0] ring-1 ring-[#5ec9e0]/25">
                  <Icon className="h-4 w-4" />
                </span>
                <span className="pt-1">{t(`points.${key}`)}</span>
              </li>
            ))}
          </ul>
        </MerchantReveal>

        {/* animation */}
        <MerchantReveal delay={120}>
          <div className="relative mx-auto w-full max-w-[520px] py-16 [perspective:1800px]">
            {/* language chip */}
            <div className="absolute left-0 top-1 z-10 flex items-center gap-2.5 rounded-full border border-[#5ec9e0]/35 bg-[#0d1738]/90 px-4 py-2.5 text-[14px] font-semibold shadow-[0_10px_30px_-8px_rgba(0,0,0,.6)] backdrop-blur sm:text-[15px]">
              <span className="text-white/90">{from}</span>
              <span className="text-[#5ec9e0]">→</span>
              <span className="text-[#5ec9e0]">{to}</span>
            </div>
            {/* done chip */}
            <div
              className={`absolute bottom-1 right-0 z-10 flex items-center gap-2 rounded-full border border-emerald-400/40 bg-[#0b2a2a]/90 px-4 py-2.5 text-[14px] font-semibold text-emerald-300 shadow-[0_10px_30px_-8px_rgba(0,0,0,.6)] backdrop-blur transition-all duration-500 sm:text-[15px] ${
                landed ? "translate-y-0 scale-100 opacity-100" : "translate-y-3 scale-90 opacity-0"
              }`}
            >
              <Check className="h-4 w-4" strokeWidth={3} />
              {t("chipSame")}
            </div>

            <div
              ref={stageRef}
              className="relative rounded-2xl p-[1px] [transform:rotateY(-7deg)_rotateX(2.5deg)] [transform-style:preserve-3d] transition-transform duration-700 ease-out hover:[transform:rotateY(0)_rotateX(0)]"
              style={
                {
                  "--y": -12,
                  "--s": 0.88,
                  background: "linear-gradient(160deg, rgba(94,201,224,.55), rgba(255,255,255,.08) 38%, rgba(94,201,224,.18))",
                  boxShadow: "0 40px 100px -20px rgba(0,0,0,.75), 0 0 80px -10px rgba(94,201,224,.28)",
                } as CSSProperties
              }
            >
              <div
                ref={flyerBox}
                className="relative w-full overflow-hidden rounded-[15px] bg-[#f6f3ee]"
                style={{ aspectRatio: `${W} / ${H}` }}
                role="img"
                aria-label={t("alt")}
              >
                <Flyer />
              </div>
            </div>
          </div>
        </MerchantReveal>
      </div>
    </section>
  );
}
