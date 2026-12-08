"use client";

import type { ReactNode } from "react";

import { IconErr, IconInfo, IconOk, IconWarn } from "./icons";

import "./auth-ui.css";

/**
 * Same look as Suliko Office's sign-in (app.suliko.ge, src/shared/auth-ui):
 * one calm page with a single soft glow, a hairline card, tinted notices.
 * Keep the two in step: tokens and class names are deliberately identical.
 */
export function AuthPage({ children }: { children: ReactNode }) {
  return (
    <div className="auth-ui au-page">
      <div className="relative flex w-full items-center justify-center">{children}</div>
    </div>
  );
}

type Kind = "info" | "success" | "warning" | "error";
const KIND: Record<Kind, { cls: string; icon: ReactNode }> = {
  info: { cls: "i", icon: <IconInfo /> },
  success: { cls: "s", icon: <IconOk /> },
  warning: { cls: "w", icon: <IconWarn /> },
  error: { cls: "e", icon: <IconErr /> },
};

/** Icon, tinted surface, text and one optional action. Errors are announced at once. */
export function AuthNotice({
  kind = "info",
  children,
  action,
}: {
  kind?: Kind;
  children: ReactNode;
  action?: { label: string; onClick: () => void };
}) {
  const k = KIND[kind];
  return (
    <div className={`au-note ${k.cls}`} role={kind === "error" ? "alert" : "status"}>
      {k.icon}
      <span>{children}</span>
      {action && (
        <button type="button" className="a" style={{ all: "unset", cursor: "pointer", marginLeft: "auto", fontWeight: 600 }} onClick={action.onClick}>
          {action.label}
        </button>
      )}
    </div>
  );
}

/** A small centred card for waiting and dead-end states. */
export function AuthStatus({
  kind,
  title,
  body,
  busy,
  children,
}: {
  kind: Kind;
  title: string;
  body?: string;
  busy?: boolean;
  children?: ReactNode;
}) {
  const k = KIND[kind];
  return (
    <section className="au-card au-center" style={{ zIndex: 2, maxWidth: 420 }} aria-busy={busy || undefined}>
      {busy ? (
        <div className="au-ring" role="presentation" />
      ) : (
        <div className={`au-ico ${k.cls}`}>
          <span style={{ transform: "scale(1.5)", display: "grid" }}>{k.icon}</span>
        </div>
      )}
      <h1 className="au-title" role={kind === "error" ? "alert" : "status"}>{title}</h1>
      {body && <p className="au-sub" style={{ marginBottom: 20 }}>{body}</p>}
      {children && <div className="au-stack" style={{ gap: 8 }}>{children}</div>}
    </section>
  );
}
