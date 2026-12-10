"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";

/**
 * The closing call to action, drawn as a drop zone. Dropping or choosing a file
 * opens the translator, where the upload actually happens (and where a new
 * account picks up its 10 gift pages).
 */
export default function LandingDrop() {
  const t = useTranslations("Landing.close");
  const router = useRouter();
  const [over, setOver] = useState(false);
  const go = () => router.push("/document");

  return (
    <label
      className={`drop${over ? " on" : ""}`}
      onDragEnter={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragOver={(e) => e.preventDefault()}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        go();
      }}
    >
      <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
        <path d="M12 16V4M7 9l5-5 5 5" />
        <path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />
      </svg>
      <b>{t("drop")}</b>
      <span className="fmts">PDF · DOCX · PNG · JPG · TXT</span>
      {/* Clicking opens the translator directly rather than a picker here. */}
      <button
        type="button"
        onClick={go}
        aria-label={t("drop")}
        style={{ position: "absolute", inset: 0, opacity: 0, cursor: "pointer", border: 0, background: "none" }}
      />
    </label>
  );
}
