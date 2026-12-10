"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useTranslations } from "next-intl";

/**
 * "The language changes. The design doesn't.": a designed Georgian brochure and
 * its English translation, either under a drag slider or side by side. The
 * brochure is built in HTML at a fixed 589 x 776 and scaled to its box, so the
 * type stays sharp at any size. Its copy is demo content, not UI text, so it
 * lives here rather than in messages.
 */

const W = 589;
const H = 776;

type Lang = "ka" | "en";
type Block = [top: number, left: number, width: number, size: number, ka: string, en: string, weight?: number, color?: string, lh?: number, align?: "right", z?: number];

const BLOCKS: Block[] = [
  [12, 39, 200, 14, "ლურჯი გზა", "Blue Road", 700, "#fff", 0, undefined, 2],
  [14, 340, 210, 10.5, "ტურები საქართველოში", "Tours in Georgia", 400, "#d7eef0", 0, "right", 2],
  [272, 62, 320, 25, "კახეთის ღვინის ტური", "Kakheti Wine Tour", 800, "#fff", 0, undefined, 3],
  [312, 62, 300, 11, "ვენახები, ქვევრის ღვინო და ქართული სუფრა ერთ მოგზაურობაში", "Vineyards, qvevri wine and a Georgian feast in one journey", 400, "#ffe9df", 15, undefined, 3],
  [503, 39, 240, 13, "ქვევრის ღვინო", "Qvevri wine", 800],
  [503, 306, 240, 13, "სიყვარულის ქალაქი", "City of Love", 800],
  [526, 39, 225, 9.5, "გასინჯე ღვინო, რომელსაც რვა ათასი წლის ისტორია აქვს და ნახე, როგორ მზადდება ის მარანში.", "Taste a wine with an eight-thousand-year tradition and see how it is made in the cellar.", 400, "#26383c", 14],
  [526, 306, 225, 9.5, "გაისეირნე ძველ ქუჩებში, აუყევი გალავანს და ალაზნის ველს ზემოდან გადახედე.", "Stroll the old streets, climb the town walls and look down over the Alazani Valley.", 400, "#26383c", 14],
  [585, 39, 250, 12, "ტურის პროგრამა", "Tour programme", 800, "#e8603c"],
  [613, 48, 60, 9.5, "დღე 1", "Day 1", 800],
  [638, 48, 60, 9.5, "დღე 2", "Day 2", 800],
  [663, 48, 60, 9.5, "დღე 3", "Day 3", 800],
  [613, 110, 430, 9.5, "გასვლა თბილისიდან, სადილი ვენახში და პირველი დეგუსტაცია", "Depart from Tbilisi, lunch in a vineyard and the first tasting"],
  [638, 110, 430, 9.5, "მარნის დათვალიერება, ქვევრის ღვინის მასტერკლასი, მწვადი", "Winery visit, qvevri wine masterclass, mtsvadi barbecue"],
  [663, 110, 430, 9.5, "ძველი ქალაქი, ხელნაკეთი ნივთების ბაზარი, დაბრუნება თბილისში", "Old town, handicraft market, return to Tbilisi"],
  [734, 58, 200, 10, "ფასი ერთ ადამიანზე", "Price per person", 400, "#cfe6e8"],
  [746, 58, 120, 22, "450 ₾", "450 ₾", 800, "#f3c93d"],
  [740, 330, 200, 9, "ფასში შედის ტრანსპორტი, სასტუმრო, დეგუსტაცია და გიდი", "Price includes transport, hotel, tastings and a guide", 400, "#cfe6e8", 13],
];

const abs = (s: CSSProperties): CSSProperties => ({ position: "absolute", ...s });

function Flyer({ lang, days }: { lang: Lang; days: string }) {
  return (
    <div className="flyer" lang={lang}>
      <div style={abs({ left: 0, top: 0, width: 589, height: 42, background: "#12606a" })} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/merchant/same-design/hero.jpg" alt="" style={abs({ left: 0, top: 42, width: 589, height: 274 })} />
      <div
        style={abs({
          left: 465, top: 69, width: 84, height: 84, borderRadius: "50%", background: "#f3c93d", color: "#14343b",
          display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", zIndex: 2,
        })}
      >
        <b style={{ fontSize: 21, lineHeight: 1 }}>3</b>
        <span style={{ fontSize: 9, fontWeight: 700, marginTop: 3 }}>{days}</span>
      </div>
      <div style={abs({ left: 39, top: 258, width: 359, height: 104, borderRadius: 6, background: "#e8603c", boxShadow: "0 6px 14px rgba(0,0,0,.18)", zIndex: 2 })} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/merchant/same-design/p1.jpg" alt="" style={abs({ left: 39, top: 382, width: 245, height: 112, borderRadius: 6 })} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/merchant/same-design/p2.jpg" alt="" style={abs({ left: 306, top: 382, width: 244, height: 112, borderRadius: 6 })} />
      {[608, 633, 658].map((y) => (
        <div key={y} style={abs({ left: 39, top: y, width: 511, height: 24, background: "#dce9ec" })} />
      ))}
      <div style={abs({ left: 39, top: 726, width: 511, height: 60, borderRadius: 6, background: "#12606a" })} />
      {BLOCKS.map((b, i) => (
        <div
          key={i}
          style={abs({
            top: b[0], left: b[1], width: b[2], fontSize: b[3], fontWeight: b[6] ?? 400, color: b[7] ?? "#0e4f57",
            lineHeight: b[8] ? `${b[8]}px` : 1.25, textAlign: b[9] ?? "left", zIndex: b[10] ?? 1,
          })}
        >
          {lang === "ka" ? b[4] : b[5]}
        </div>
      ))}
    </div>
  );
}

export default function LandingCompare() {
  const t = useTranslations("Landing.same");
  const stage = useRef<HTMLDivElement>(null);
  const [x, setX] = useState(50);
  const [view, setView] = useState<"one" | "sbs">("one");

  // Scale every fixed-size brochure to its box.
  useEffect(() => {
    const root = stage.current;
    if (!root) return;
    const boxes = Array.from(root.querySelectorAll<HTMLElement>(".cmp"));
    const fit = () => boxes.forEach((c) => c.clientWidth && c.style.setProperty("--s", String(c.clientWidth / W)));
    fit();
    const ro = new ResizeObserver(fit);
    boxes.forEach((c) => ro.observe(c));
    return () => ro.disconnect();
  }, []);

  const orig = <span className="lbl l">{t("orig")}</span>;
  const tr = <span className="lbl r">{t("tr")}</span>;

  return (
    <div className={`cmpw${view === "sbs" ? " sbs" : ""}`} ref={stage}>
      <div className="utabs">
        <div className="t" role="group" aria-label={t("view")}>
          <button type="button" aria-pressed={view === "one"} onClick={() => setView("one")}>
            {t("slider")}
          </button>
          <button type="button" aria-pressed={view === "sbs"} onClick={() => setView("sbs")}>
            {t("sbs")}
          </button>
        </div>
        <span className="lp">
          {t("from")} → {t("to")}
        </span>
      </div>
      <div className="one">
        <div className="cmp drag" style={{ "--x": `${x}%`, aspectRatio: `${W} / ${H}` } as CSSProperties}>
          <div className="fl ka">
            <Flyer lang="ka" days="დღე" />
          </div>
          <div className="fl en" aria-hidden="true">
            <Flyer lang="en" days="days" />
          </div>
          {orig}
          {tr}
          <div className="handle">
            <span className="knob">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                <path d="M9 6l-6 6 6 6M15 6l6 6-6 6" />
              </svg>
            </span>
          </div>
          <input type="range" min={0} max={100} value={x} onChange={(e) => setX(Number(e.target.value))} aria-label={t("compare")} />
        </div>
      </div>
      <div className="side">
        <div className="cmp">
          <div className="fl">
            <Flyer lang="ka" days="დღე" />
          </div>
          {orig}
        </div>
        <div className="cmp">
          <div className="fl">
            <Flyer lang="en" days="days" />
          </div>
          {tr}
        </div>
      </div>
    </div>
  );
}
