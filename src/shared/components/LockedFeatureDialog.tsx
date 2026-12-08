"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X, type LucideIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { DialogOverlay, DialogPortal } from "@/features/ui/components/ui/dialog";
import { TIER_PRICE_GEL, type Feature, type Tier } from "@/shared/entitlements";

type Lang = "ka" | "en";

/** Three short words, one per card floating above the plan that has the feature. */
const CARDS: Record<Feature, Record<Lang, [string, string, string]>> = {
  translations: { en: ["Deadlines", "Files", "Delivery"], ka: ["ვადები", "ფაილები", "ჩაბარება"] },
  clients: { en: ["Contacts", "History", "Search"], ka: ["კონტაქტები", "ისტორია", "ძიება"] },
  finances: { en: ["Invoices", "Payments", "Totals"], ka: ["ინვოისები", "გადახდები", "ჯამები"] },
  calculator: { en: ["Quotes", "Pages", "Rates"], ka: ["ფასები", "გვერდები", "ტარიფები"] },
  dashboard: { en: ["Overview", "Due soon", "Shortcuts"], ka: ["მიმოხილვა", "ვადები", "ბმულები"] },
  translators: { en: ["Team", "Languages", "Assign"], ka: ["გუნდი", "ენები", "მინიჭება"] },
  notaries: { en: ["Notaries", "Contacts", "Copies"], ka: ["ნოტარიუსები", "კონტაქტები", "ასლები"] },
  notifications: { en: ["Alerts", "Status", "Team feed"], ka: ["შეტყობინება", "სტატუსი", "ლენტა"] },
  reports: { en: ["Revenue", "By client", "Export"], ka: ["შემოსავალი", "კლიენტებით", "ექსპორტი"] },
  users: { en: ["Invites", "Roles", "Access"], ka: ["მოწვევები", "როლები", "წვდომა"] },
};

const NAMES: Record<Lang, Record<Tier, string>> = {
  en: { free: "Free", starter20: "Starter 20", starter50: "Starter 50", freelancer: "Freelancer", bureau: "Bureau" },
  ka: { free: "უფასო", starter20: "სტარტერი 20", starter50: "სტარტერი 50", freelancer: "ფრილანსერი", bureau: "ბიურო" },
};

const TEXT = {
  en: {
    title: (feature: string) => `Unlock ${feature}`,
    line: (plan: string) => `Included from the ${plan} plan.`,
    price: (p: number) => `${p} GEL`,
    perMonth: "/ month",
    upgrade: (plan: string) => `Upgrade to ${plan}`,
    now: "Your plan now",
    payg: "Pay as you go",
    starter: "Starter",
    fromStarter: (p: number) => `from ${p} GEL`,
    gel: (p: number) => `${p} GEL`,
    gelMonth: (p: number) => `${p} GEL / month`,
    stackLabel: "Plan layers: each plan includes the ones below it. The highlighted plan includes this feature.",
  },
  ka: {
    title: (feature: string) => `განბლოკეთ: ${feature}`,
    line: (plan: string) => `შედის პაკეტში: ${plan}.`,
    price: (p: number) => `${p} ლარი`,
    perMonth: "/ თვე",
    upgrade: (plan: string) => `გადადით პაკეტზე: ${plan}`,
    now: "თქვენი პაკეტი",
    payg: "უფასო",
    starter: "სტარტერი",
    fromStarter: (p: number) => `${p} ლარიდან`,
    gel: (p: number) => `${p} ლარი`,
    gelMonth: (p: number) => `${p} ლარი / თვე`,
    stackLabel: "პაკეტების ფენები: ყოველი პაკეტი მოიცავს ქვემოთა პაკეტებს. გამოკვეთილი პაკეტი მოიცავს ამ ფუნქციას.",
  },
} as const;

/** The four layers, bottom to top. The two Starters are one layer. */
const LAYERS = ["free", "starter", "freelancer", "bureau"] as const;
type Layer = (typeof LAYERS)[number];

function layerOf(tier: Tier): Layer {
  return tier === "starter20" || tier === "starter50" ? "starter" : tier;
}

const STEP = 44;
const BASE_TOP = 286;

interface Props {
  /** The locked module: its address ("clients"), name and the lowest plan that has it. Null: closed. */
  item: { href: string; label: string; requires?: Tier; Icon?: LucideIcon; inkClass?: string } | null;
  current: Tier;
  salesEmail: string;
  onClose: () => void;
}

/** One isometric slab whose top vertex is at (0, top). */
function Slab({ top, kind }: { top: number; kind: "plain" | "lit" }) {
  const lit = kind === "lit";
  const edge = lit ? "#b3beff" : "#3a3a48";
  const w = lit ? 1.2 : 1;
  return (
    <>
      <polygon points={`-110.9,${top + 78} 0,${top + 142} 0,${top + 128} -110.9,${top + 64}`} fill={lit ? "#3a52d8" : "#15151d"} stroke={edge} strokeWidth={w} strokeLinejoin="round" />
      <polygon points={`110.9,${top + 78} 0,${top + 142} 0,${top + 128} 110.9,${top + 64}`} fill={lit ? "#2a3cae" : "#101017"} stroke={edge} strokeWidth={w} strokeLinejoin="round" />
      <polygon points={`0,${top} 110.9,${top + 64} 0,${top + 128} -110.9,${top + 64}`} fill={lit ? "url(#lfd-hot)" : "url(#lfd-slab)"} stroke={edge} strokeWidth={w} strokeLinejoin="round" />
      <g stroke="#fff" strokeOpacity={lit ? 0.22 : 0.06} strokeWidth={1} fill="none">
        <path d={`M27.7 ${top + 16}L-83.1 ${top + 80}M-27.7 ${top + 16}L83.1 ${top + 80}`} />
        <path d={`M55.4 ${top + 32}L-55.4 ${top + 96}M-55.4 ${top + 32}L55.4 ${top + 96}`} />
        <path d={`M83.1 ${top + 48}L-27.7 ${top + 112}M-83.1 ${top + 48}L27.7 ${top + 112}`} />
      </g>
    </>
  );
}

function Stack({ lang, current, target, words }: { lang: Lang; current: Layer; target: Layer; words: [string, string, string] }) {
  const text = TEXT[lang];
  const targetIndex = LAYERS.indexOf(target);
  const currentIndex = LAYERS.indexOf(current);
  const topOf = (index: number) => BASE_TOP - STEP * index;
  const T = topOf(targetIndex);
  const viewTop = T - 88;
  const sub: Record<Layer, string> = {
    free: "",
    starter: text.fromStarter(TIER_PRICE_GEL.starter20 ?? 20),
    freelancer: text.gelMonth(TIER_PRICE_GEL.freelancer ?? 99),
    bureau: text.gel(TIER_PRICE_GEL.bureau ?? 299),
  };
  const name: Record<Layer, string> = {
    free: text.payg,
    starter: text.starter,
    freelancer: NAMES[lang].freelancer,
    bureau: NAMES[lang].bureau,
  };
  const font = "Inter, system-ui, sans-serif";

  return (
    <svg
      viewBox={`-148 ${viewTop} 431 ${442 - viewTop}`}
      className="absolute inset-0 block h-full w-full"
      role="img"
      aria-label={text.stackLabel}
      preserveAspectRatio="xMidYMid meet"
    >
      <defs>
        <linearGradient id="lfd-hot" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#8fa0ff" stopOpacity=".9" /><stop offset="1" stopColor="#5470ff" stopOpacity=".75" /></linearGradient>
        <linearGradient id="lfd-slab" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#2a2a38" /><stop offset="1" stopColor="#1b1b25" /></linearGradient>
        <radialGradient id="lfd-glow" cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#5b73ff" stopOpacity=".5" /><stop offset="1" stopColor="#5b73ff" stopOpacity="0" /></radialGradient>
        <linearGradient id="lfd-bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#14183a" /><stop offset=".7" stopColor="#0d0d12" /></linearGradient>
      </defs>
      <rect x="-2000" y="-2000" width="4000" height="4000" fill="url(#lfd-bg)" />
      <ellipse cx="0" cy={T + 54} rx="160" ry="100" fill="url(#lfd-glow)" />

      {LAYERS.map((layer, index) => {
        const top = topOf(index);
        const isTarget = index === targetIndex;
        const above = index > targetIndex;
        const isCurrent = index === currentIndex;
        const labelFill = isTarget ? "#fff" : above ? "#76768a" : "#a0a0ae";
        const subFill = isCurrent ? "#c3ccff" : isTarget ? "#c3ccff" : "#8a8a9a";
        return (
          <g key={layer}>
            {/* Slabs above the target are drawn after the cards (below), so they sit in front, dimmed. */}
            {!above && (
              <>
                <Slab top={top} kind={isTarget ? "lit" : "plain"} />
                <g stroke="#4a4f80" strokeOpacity=".55" strokeDasharray="3 4" fill="none">
                  <path d={`M110.9 ${top + 64}V${top + 34}`} />
                  <path d={`M0 ${top + 128}V${top + 98}`} />
                  <path d={`M-110.9 ${top + 64}V${top + 34}`} />
                </g>
                <path d={`M115 ${top + 71}H141`} stroke={isTarget ? "#8fa2ff" : "#3a3a48"} strokeWidth="1" />
                <circle cx="115" cy={top + 71} r="2.5" fill={isTarget ? "#8fa2ff" : "#4a4a5a"} />
                <text x="149" y={top + 70} fontFamily={font} fontSize="14.5" fontWeight={isTarget ? 650 : 600} fill={labelFill}>{name[layer]}</text>
                <text x="149" y={top + 85} fontFamily={font} fontSize="12" fill={subFill}>{isCurrent ? text.now : sub[layer]}</text>
              </>
            )}
          </g>
        );
      })}

      {/* The feature's block on the lit slab. */}
      <polygon points={`-38.1,${T + 64} 0,${T + 86} 0,${T + 52} -38.1,${T + 30}`} fill="#9aa8ff" stroke="#fff" strokeWidth=".8" strokeLinejoin="round" />
      <polygon points={`38.1,${T + 64} 0,${T + 86} 0,${T + 52} 38.1,${T + 30}`} fill="#7686f0" stroke="#fff" strokeWidth=".8" strokeLinejoin="round" />
      <polygon points={`0,${T + 8} 38.1,${T + 30} 0,${T + 52} -38.1,${T + 30}`} fill="#f4f6ff" stroke="#fff" strokeWidth=".8" strokeLinejoin="round" />
      <g transform={`translate(0 ${T + 30})`} aria-hidden>
        <g transform="scale(1,.58) rotate(45)">
          <path d="M-7 -8h10l5 5v13h-15z" fill="none" stroke="#3a52d8" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M-3 0h8M-3 4h8" stroke="#3a52d8" strokeWidth="2" strokeLinecap="round" />
        </g>
      </g>

      {/* Three cards of what the feature is. */}
      {[
        { x: -140, y: T - 40, delay: "0s" },
        { x: -60, y: T - 74, delay: "0.8s" },
        { x: 20, y: T - 40, delay: "1.6s" },
      ].map((card, i) => (
        <g key={i} transform={`translate(${card.x} ${card.y})`}>
          <g className="lfd-float" style={{ animationDelay: card.delay }}>
            <rect width="120" height="30" rx="10" fill="#171822" stroke="#4a58c8" />
            <circle cx="16" cy="15" r="5" fill="#7c8cff" />
            <text x="30" y="19.5" fontFamily={font} fontSize="12.5" fontWeight="600" fill="#eef0ff">{words[i]}</text>
          </g>
        </g>
      ))}

      {/* Plans above the lit one, in front and dimmed. */}
      {LAYERS.map((layer, index) => {
        if (index <= targetIndex) return null;
        const top = topOf(index);
        return (
          <g key={layer} opacity=".55">
            <Slab top={top} kind="plain" />
            <path d={`M115 ${top + 71}H141`} stroke="#3a3a48" strokeWidth="1" />
            <circle cx="115" cy={top + 71} r="2.5" fill="#4a4a5a" />
            <text x="149" y={top + 70} fontFamily={font} fontSize="14.5" fontWeight="600" fill="#a0a0ae">{name[layer]}</text>
            <text x="149" y={top + 85} fontFamily={font} fontSize="12" fill="#8a8a9a">{sub[layer]}</text>
          </g>
        );
      })}

      {/* "Your plan now": the pulsing dot. */}
      <circle className="lfd-pulse" cx="115" cy={topOf(currentIndex) + 71} r="6" fill="#8fa2ff" />
      <circle cx="115" cy={topOf(currentIndex) + 71} r="4" fill="#fff" />
    </svg>
  );
}

/**
 * Shown where a module above the person's plan was clicked. The picture does
 * the explaining: the plans as stacked layers, the person's own marked, the
 * one that has the feature glowing with three cards above it. Below the
 * words: a title, one line, the price and one button. The plan is changed by
 * writing to sales until subscriptions are live. Always dark, like the
 * design it follows.
 */
export default function LockedFeatureDialog({ item, current, salesEmail, onClose }: Props) {
  const locale = useLocale();
  const tA = useTranslations("A11y");
  const lang: Lang = locale === "en" ? "en" : "ka";
  const text = TEXT[lang];
  const required: Tier = item?.requires ?? "freelancer";
  const price = TIER_PRICE_GEL[required];
  const words = item && item.href in CARDS ? CARDS[item.href as Feature][lang] : (["", "", ""] as [string, string, string]);

  return (
    <DialogPrimitive.Root open={item !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogPortal>
        <DialogOverlay />
        <DialogPrimitive.Content className="data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-1.5rem)] w-[calc(100%-1.5rem)] max-w-[900px] -translate-x-1/2 -translate-y-1/2 flex-col overflow-y-auto rounded-[22px] border border-[#26262d] bg-[#0d0d10] text-[#ededf0] shadow-[0_40px_120px_rgba(0,0,0,.7)] duration-200 md:min-h-[420px] md:flex-row">
          <style>{`
            .lfd-float{animation:lfd-float 5s ease-in-out infinite}
            .lfd-pulse{transform-box:fill-box;transform-origin:center;animation:lfd-pulse 2.4s ease-out infinite}
            @keyframes lfd-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}
            @keyframes lfd-pulse{0%{transform:scale(.7);opacity:.75}100%{transform:scale(2.4);opacity:0}}
            @media (prefers-reduced-motion:reduce){.lfd-float,.lfd-pulse{animation:none}}
          `}</style>

          <DialogPrimitive.Close
            className="absolute top-3 right-3 z-10 flex size-11 items-center justify-center rounded-xl bg-white/[.06] text-[#c4c4cc] transition-colors hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-[#8fa2ff] focus-visible:outline-none"
            aria-label={tA("close")}
          >
            <X className="size-4" aria-hidden />
          </DialogPrimitive.Close>

          {item && (
            <>
              {/* The picture: on top on a phone, on the right from md up. */}
              <div className="relative order-first h-[230px] shrink-0 border-b border-[#1c1c24] md:order-last md:h-auto md:min-h-[380px] md:flex-[1.5_1_0%] md:border-b-0 md:border-l">
                <Stack lang={lang} current={layerOf(current)} target={layerOf(required)} words={words} />
              </div>

              <div className="flex flex-1 flex-col gap-5 p-6 md:flex-[1_1_0%] md:px-9 md:pt-11 md:pb-8">
                <div className="flex flex-col gap-2.5">
                  <DialogPrimitive.Title className="pr-10 text-2xl leading-tight font-bold tracking-tight md:pr-0 md:text-3xl">
                    {text.title(item.label)}
                  </DialogPrimitive.Title>
                  <DialogPrimitive.Description className="text-[15.5px] leading-relaxed text-[#b4b4bf]">
                    {text.line(NAMES[lang][required])}
                  </DialogPrimitive.Description>
                </div>
                <div className="flex items-baseline gap-2 md:mt-auto">
                  <span className="text-3xl font-bold tracking-tight md:text-4xl">{price === null ? "0" : text.price(price)}</span>
                  <span className="text-sm text-[#9a9aa6]">{text.perMonth}</span>
                </div>
                <a
                  href={`mailto:${salesEmail}?subject=${encodeURIComponent(`Suliko: ${NAMES.en[required]}`)}`}
                  className="block rounded-xl bg-gradient-to-b from-[#5873ff] to-[#3a52e8] px-5 py-3.5 text-center text-[15px] font-semibold text-white shadow-[0_8px_24px_rgba(63,92,243,.35),0_1px_0_rgba(255,255,255,.25)_inset] transition-[filter] hover:brightness-110 focus-visible:ring-2 focus-visible:ring-[#c3ccff] focus-visible:outline-none"
                >
                  {text.upgrade(NAMES[lang][required])}
                </a>
              </div>
            </>
          )}
        </DialogPrimitive.Content>
      </DialogPortal>
    </DialogPrimitive.Root>
  );
}
