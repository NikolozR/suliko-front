"use client";
import React, { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { listUserTiers, setUserTier, type TierUser } from "@/features/adminTiers/services/adminTiersService";
import { TIERS, TIER_PRICE_GEL, tierRank, type Tier } from "@/shared/entitlements";

const field: React.CSSProperties = {
  background: "var(--card)",
  color: "var(--foreground)",
  border: "1px solid var(--border)",
  borderRadius: 8,
  padding: "6px 10px",
  fontSize: 13,
  colorScheme: "light dark",
};
const cell: React.CSSProperties = { padding: "10px 12px", textAlign: "left", fontSize: 13, borderBottom: "1px solid var(--border)" };
const PAGE_SIZE = 50;

/** Tiers that carry business-system data: leaving them for a lower one removes that data. */
const hasBusinessData = (tier: Tier) => tierRank(tier) >= tierRank("freelancer");

export default function TiersManager() {
  const t = useTranslations("AdminTiers");
  const [users, setUsers] = useState<TierUser[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Tier | "all">("all");
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ id: string; text: string; ok: boolean } | null>(null);

  useEffect(() => {
    listUserTiers().then(setUsers).catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, []);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (users ?? []).filter(
      (u) =>
        (filter === "all" || u.tier === filter) &&
        (!q || [u.name, u.email, u.phone].some((v) => v.toLowerCase().includes(q))),
    );
  }, [users, search, filter]);

  const counts = useMemo(() => {
    const c = Object.fromEntries(TIERS.map((x) => [x, 0])) as Record<Tier, number>;
    for (const u of users ?? []) c[u.tier] += 1;
    return c;
  }, [users]);

  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const shown = rows.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  async function change(user: TierUser, next: Tier) {
    if (next === user.tier) return;
    if (hasBusinessData(user.tier) && tierRank(next) < tierRank(user.tier) && !hasBusinessData(next)) {
      if (!window.confirm(t("confirmDowngrade", { name: user.name || user.email, tier: t(`tier.${next}`) }))) return;
    }
    setBusy(user.id);
    setNotice(null);
    try {
      await setUserTier(user.id, next);
      setUsers((all) => all?.map((u) => (u.id === user.id ? { ...u, tier: next, tierKnown: true } : u)) ?? null);
      setNotice({ id: user.id, ok: true, text: t("saved") });
    } catch (e) {
      setNotice({ id: user.id, ok: false, text: e instanceof Error ? e.message : t("failed") });
    } finally {
      setBusy(null);
    }
  }

  if (error) return <p style={{ color: "var(--destructive)" }}>{error}</p>;
  if (!users) return <p style={{ color: "var(--muted-foreground)" }}>{t("loading")}</p>;

  return (
    <div>
      <h1 style={{ fontWeight: 700, fontSize: 22, margin: "0 0 4px" }}>{t("title")}</h1>
      <p style={{ color: "var(--muted-foreground)", fontSize: 13, margin: "0 0 16px" }}>{t("hint")}</p>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 16 }}>
        {TIERS.map((tier) => (
          <button
            key={tier}
            type="button"
            onClick={() => { setFilter(filter === tier ? "all" : tier); setPage(0); }}
            aria-pressed={filter === tier}
            style={{ ...field, cursor: "pointer", fontWeight: filter === tier ? 700 : 400, minHeight: 36 }}
          >
            {t(`tier.${tier}`)}: {counts[tier]}
          </button>
        ))}
      </div>

      <input
        type="search"
        value={search}
        onChange={(e) => { setSearch(e.target.value); setPage(0); }}
        placeholder={t("search")}
        aria-label={t("search")}
        style={{ ...field, width: "100%", maxWidth: 360, marginBottom: 12, minHeight: 36 }}
      />

      <div style={{ overflowX: "auto", background: "var(--card)", border: "1px solid var(--border)", borderRadius: 12 }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr>
              <th style={cell}>{t("col.user")}</th>
              <th style={cell}>{t("col.contact")}</th>
              <th style={cell}>{t("col.tier")}</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((u) => (
              <tr key={u.id}>
                <td style={cell}>{u.name || "-"}</td>
                <td style={cell}>{[u.email, u.phone].filter(Boolean).join(" · ") || "-"}</td>
                <td style={cell}>
                  <select
                    value={u.tier}
                    disabled={busy === u.id}
                    onChange={(e) => change(u, e.target.value as Tier)}
                    aria-label={t("col.tier")}
                    style={{ ...field, minHeight: 36 }}
                  >
                    {TIERS.map((tier) => (
                      <option key={tier} value={tier}>
                        {t(`tier.${tier}`)}
                        {TIER_PRICE_GEL[tier] ? ` (${TIER_PRICE_GEL[tier]} ₾)` : ""}
                      </option>
                    ))}
                  </select>
                  {notice?.id === u.id && (
                    <span role="status" style={{ marginLeft: 8, fontSize: 12, color: notice.ok ? "var(--status-success)" : "var(--destructive)" }}>
                      {notice.text}
                    </span>
                  )}
                </td>
              </tr>
            ))}
            {shown.length === 0 && (
              <tr><td style={cell} colSpan={3}>{t("none")}</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {pages > 1 && (
        <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 12, fontSize: 13 }}>
          <button type="button" style={field} disabled={page === 0} onClick={() => setPage(page - 1)}>{t("prev")}</button>
          <span>{page + 1} / {pages}</span>
          <button type="button" style={field} disabled={page >= pages - 1} onClick={() => setPage(page + 1)}>{t("next")}</button>
        </div>
      )}
    </div>
  );
}
