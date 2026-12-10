"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

const ENDPOINT = "https://content.api24.ge/api/Content/translate";

/* Static, hand-highlighted samples (our own strings, no user input). */
const CODE = {
  curl: `<span class="k4"># Translate one piece of text</span>
curl -X POST https://content.api24.ge<span class="k1">/api/Content/translate</span> \\
  -H <span class="k1">"Content-Type: application/json"</span> \\
  -d <span class="k1">'{ "description": "Payment is due within 10 business days.",
        "languageId": <span class="k2">2</span>, "uniqueKey": "your-unique-key" }'</span>

<span class="k3">200 OK</span>  { "translatedText": <span class="k1">"Zahlung ist innerhalb von 10 Werktagen fällig."</span> }`,
  js: `<span class="k2">const</span> res = <span class="k2">await</span> fetch(<span class="k1">"${ENDPOINT}"</span>, {
  method: <span class="k1">"POST"</span>,
  headers: { <span class="k1">"Content-Type"</span>: <span class="k1">"application/json"</span> },
  body: JSON.stringify({
    description: <span class="k1">"Payment is due within 10 business days."</span>,
    languageId: <span class="k2">2</span>,
    uniqueKey: <span class="k1">"your-unique-key"</span>,
  }),
});
<span class="k2">const</span> { translatedText } = <span class="k2">await</span> res.json();`,
  py: `<span class="k2">import</span> requests

r = requests.post(<span class="k1">"${ENDPOINT}"</span>, json={
    <span class="k1">"description"</span>: <span class="k1">"Payment is due within 10 business days."</span>,
    <span class="k1">"languageId"</span>: <span class="k2">2</span>,
    <span class="k1">"uniqueKey"</span>: <span class="k1">"your-unique-key"</span>,
})
<span class="k2">print</span>(r.json()[<span class="k1">"translatedText"</span>])`,
} as const;

const TABS = [
  ["curl", "curl"],
  ["js", "JavaScript"],
  ["py", "Python"],
] as const;

export default function LandingApiCode() {
  const t = useTranslations("Landing.dev");
  const [tab, setTab] = useState<keyof typeof CODE>("curl");
  return (
    <div className="code rv">
      <div className="cbar">
        <div className="tabs" role="group" aria-label={t("codeLang")}>
          {TABS.map(([k, label]) => (
            <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(k)}>
              {label}
            </button>
          ))}
        </div>
        <Link className="docs" href="/developers">
          {t("docs")}
        </Link>
      </div>
      <pre dangerouslySetInnerHTML={{ __html: CODE[tab] }} />
    </div>
  );
}
