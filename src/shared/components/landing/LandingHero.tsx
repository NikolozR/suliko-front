"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

/** The fullscreen hero film, with a pause control. Reduced motion starts it paused. */
export default function LandingHero() {
  const t = useTranslations("Landing.hero");
  const video = useRef<HTMLVideoElement>(null);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      video.current?.pause();
      setPaused(true);
    }
  }, []);

  const toggle = () => {
    const v = video.current;
    if (!v) return;
    if (v.paused) {
      v.play().catch(() => {});
      setPaused(false);
    } else {
      v.pause();
      setPaused(true);
    }
  };

  return (
    <section className="hero" id="top">
      <video ref={video} autoPlay muted loop playsInline poster="/merchant-video/suliko_hero_poster.jpg">
        <source src="/merchant-video/suliko_hero_web_720p.webm" type="video/webm" media="(max-width: 900px)" />
        <source src="/merchant-video/suliko_hero_web_720p.mp4" type="video/mp4" media="(max-width: 900px)" />
        <source src="/merchant-video/suliko_hero_web_1080p.mp4" type="video/mp4" />
      </video>
      <div className="shade" />
      <div className="hin">
        <h1>{t("title")}</h1>
        <div className="hside">
          <p className="sub">{t("subtitle")}</p>
        </div>
      </div>
      <div className="meta">
        <span>{t("small")}</span>
        <span className="mr">
          <Link className="btn w" href="/document">
            {t("cta")}
          </Link>
          <button className="pause" type="button" onClick={toggle} aria-label={paused ? t("play") : t("pause")}>
            {paused ? (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M7 4v16l13-8z" />
              </svg>
            ) : (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <rect x="6" y="5" width="4" height="14" rx="1" />
                <rect x="14" y="5" width="4" height="14" rx="1" />
              </svg>
            )}
          </button>
        </span>
      </div>
    </section>
  );
}
