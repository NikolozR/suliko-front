"use client";
// Moved from Suliko Office (app.suliko.ge) by scripts/sync-office.mjs. Edit it
// here: app.suliko.ge's copy is frozen.

import { Link } from "@office/i18n/navigation";
import {
  type ComponentProps,
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { useFormStatus } from "react-dom";
import { useTranslations } from "next-intl";

import { IconClock, IconErr, IconInfo, IconOk, IconWarn } from "./icons";

import "./auth-ui.css";

/** Full-page frame for every signed-out screen: calm background, one glow, one card. */
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="auth-ui au-page">
      <main id="main-content" className="w-full" style={{ display: "flex", justifyContent: "center" }}>
        {children}
      </main>
    </div>
  );
}

/** The card: mark, title, subtitle, then the screen's own content. */
export function AuthCard({
  title,
  subtitle,
  children,
  mark = true,
  wide = false,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  mark?: boolean;
  wide?: boolean;
}) {
  return (
    <section className={`au-card${wide ? " wide" : ""}`}>
      {mark && (
        <div className="au-mark" aria-hidden>
          <span>S</span>
        </div>
      )}
      <h1 className="au-title">{title}</h1>
      {subtitle ? <p className="au-sub">{subtitle}</p> : <div style={{ height: 20 }} />}
      {children}
    </section>
  );
}

type NoticeKind = "info" | "success" | "warning" | "error";
const KIND: Record<NoticeKind, { cls: string; icon: ReactNode }> = {
  info: { cls: "i", icon: <IconInfo /> },
  success: { cls: "s", icon: <IconOk /> },
  warning: { cls: "w", icon: <IconWarn /> },
  error: { cls: "e", icon: <IconErr /> },
};

/** A tinted message with an icon and one optional action. Errors are announced at once. */
export function AuthNotice({
  kind = "info",
  children,
  action,
}: {
  kind?: NoticeKind;
  children: ReactNode;
  action?: { label: string; href: string };
}) {
  const k = KIND[kind];
  return (
    <div className={`au-note ${k.cls}`} role={kind === "error" ? "alert" : "status"}>
      {k.icon}
      <span>{children}</span>
      {action && (
        <Link className="a" href={action.href}>
          {action.label}
        </Link>
      )}
    </div>
  );
}

/** Label above, hint or error below, linked for screen readers. */
export function AuthField({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: (a: { id: string; describedBy?: string; invalid: boolean }) => ReactNode;
}) {
  const id = useId();
  const msg = error ?? hint;
  const describedBy = msg ? `${id}-d` : undefined;
  return (
    <div className="au-fld">
      <label htmlFor={id}>{label}</label>
      {children({ id, describedBy, invalid: Boolean(error) })}
      {msg && (
        <p id={describedBy} className={`au-hint${error ? " e" : ""}`}>
          {msg}
        </p>
      )}
    </div>
  );
}

/** Plain text-like input in the auth style. */
export function AuthInput({
  invalid,
  ...props
}: ComponentProps<"input"> & { invalid?: boolean }) {
  return (
    <div className="au-in" data-invalid={invalid ? "true" : undefined}>
      <input aria-invalid={invalid || undefined} {...props} />
    </div>
  );
}

/** Password input with show/hide and a Caps Lock warning. Paste is never blocked. */
export function PasswordInput({
  invalid,
  ...props
}: Omit<ComponentProps<"input">, "type"> & { invalid?: boolean }) {
  const t = useTranslations("auth.ui");
  const [shown, setShown] = useState(false);
  const [caps, setCaps] = useState(false);
  const onKey = (e: KeyboardEvent<HTMLInputElement>) =>
    setCaps(e.getModifierState?.("CapsLock") ?? false);
  return (
    <>
      <div className="au-in" data-invalid={invalid ? "true" : undefined}>
        <input
          {...props}
          type={shown ? "text" : "password"}
          aria-invalid={invalid || undefined}
          onKeyDown={onKey}
          onKeyUp={onKey}
          onBlur={() => setCaps(false)}
        />
        <button
          type="button"
          className="au-reveal"
          aria-pressed={shown}
          onClick={() => setShown((v) => !v)}
        >
          {shown ? t("hide") : t("show")}
        </button>
      </div>
      {caps && (
        <p className="au-hint" role="status" style={{ color: "var(--au-wn)" }}>
          {t("capsLock")}
        </p>
      )}
    </>
  );
}

/** Live checklist for a new password. The server stays the judge. */
export function PasswordRules({ value, confirm }: { value: string; confirm?: string }) {
  const t = useTranslations("auth.ui");
  const rules = [
    { ok: value.length >= 12, label: t("rule12") },
    ...(confirm !== undefined
      ? [{ ok: value.length > 0 && value === confirm, label: t("ruleMatch") }]
      : []),
  ];
  const done = rules.filter((r) => r.ok).length;
  return (
    <div aria-live="polite">
      <div className="au-meter" aria-hidden>
        {rules.map((_, i) => (
          <i key={i} className={i < done ? "on" : ""} />
        ))}
      </div>
      <ul className="au-chk">
        {rules.map((r) => (
          <li key={r.label} className={r.ok ? "ok" : ""}>
            {r.label}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Primary submit button: spinner and disabled while the form is working, label unchanged. */
export function SubmitButton({ children, disabled }: { children: ReactNode; disabled?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="au-btn" disabled={pending || disabled} aria-busy={pending}>
      {pending && <span className="au-spin" aria-hidden />}
      {children}
    </button>
  );
}

/** A link styled as a button (primary, secondary or quiet). */
export function AuthLinkButton({
  href,
  variant = "primary",
  children,
  external,
}: {
  href: string;
  variant?: "primary" | "sec" | "gh";
  children: ReactNode;
  external?: boolean;
}) {
  const cls = `au-btn${variant === "primary" ? "" : ` ${variant}`}`;
  return external ? (
    <a className={cls} href={href}>
      {children}
    </a>
  ) : (
    <Link className={cls} href={href}>
      {children}
    </Link>
  );
}

/** Replaces every dead end: what happened, why, one next step. */
export function StatusPage({
  kind,
  icon,
  title,
  body,
  children,
  busy,
}: {
  kind: NoticeKind;
  icon?: ReactNode;
  title: string;
  body?: string;
  children?: ReactNode;
  busy?: boolean;
}) {
  const k = KIND[kind];
  return (
    <section className="au-card au-center" aria-busy={busy || undefined}>
      {busy ? (
        <div className="au-ring" role="presentation" />
      ) : (
        <div className={`au-ico ${k.cls}`}>{icon ?? <span style={{ transform: "scale(1.5)", display: "grid" }}>{k.icon}</span>}</div>
      )}
      <h1 className="au-title" role={kind === "error" ? "alert" : "status"}>
        {title}
      </h1>
      {body && <p className="au-sub" style={{ marginBottom: 20 }}>{body}</p>}
      <div className="au-stack" style={{ gap: 8 }}>{children}</div>
    </section>
  );
}

/**
 * A rate-limit notice that counts down and re-enables the form itself.
 * Announced once when it appears and once at zero, never every second.
 * `onDone` lets the form re-enable its button.
 */
export function RetryCountdown({
  seconds,
  message,
  onDone,
}: {
  seconds: number;
  message: string;
  onDone?: () => void;
}) {
  const t = useTranslations("auth.ui");
  const [left, setLeft] = useState(seconds);
  useEffect(() => {
    setLeft(seconds);
    const end = Date.now() + seconds * 1000;
    const id = setInterval(() => {
      const r = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setLeft(r);
      if (r === 0) {
        clearInterval(id);
        onDone?.();
      }
    }, 500);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seconds]);
  const mm = Math.floor(left / 60);
  const ss = String(left % 60).padStart(2, "0");
  return (
    <>
      <div className="au-note w">
        <IconClock />
        <span>
          {message}{" "}
          {left > 0 ? (
            <b aria-hidden>{t("tryIn", { time: `${mm}:${ss}` })}</b>
          ) : (
            <b>{t("canRetry")}</b>
          )}
        </span>
      </div>
      <span className="sr-only" role="status">
        {left === 0 ? t("canRetry") : left === seconds ? t("tryIn", { time: `${mm}:${ss}` }) : ""}
      </span>
    </>
  );
}

/**
 * One-time code entry: six cells drawn over ONE real input, so paste, autofill
 * and screen readers behave. A recovery code (abcde-fghij) switches to a plain
 * text field via the `recovery` prop.
 */
export function CodeInput({
  name = "code",
  invalid,
  recovery = false,
  describedBy,
  id,
}: {
  name?: string;
  invalid?: boolean;
  recovery?: boolean;
  describedBy?: string;
  id: string;
}) {
  const [value, setValue] = useState("");
  const ref = useRef<HTMLInputElement>(null);
  if (recovery) {
    return (
      <AuthInput
        id={id}
        name={name}
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        maxLength={11}
        placeholder="abcde-fghij"
        required
        aria-describedby={describedBy}
        invalid={invalid}
      />
    );
  }
  const cells = Array.from({ length: 6 }, (_, i) => value[i] ?? "");
  const cur = Math.min(value.length, 5);
  return (
    <div className="au-otp">
      <input
        ref={ref}
        id={id}
        name={name}
        value={value}
        onChange={(e) => {
          const v = e.target.value.replace(/\D/g, "").slice(0, 6);
          setValue(v);
          if (v.length === 6) e.target.form?.requestSubmit();
        }}
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]{6}"
        maxLength={6}
        autoFocus
        required
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        aria-label="6"
        className="au-otp-input"
      />
      <div aria-hidden className="au-otp-cells">
        {cells.map((c, i) => (
          <div key={i} data-cur={i === cur && value.length < 6 ? "true" : undefined} data-bad={invalid ? "true" : undefined}>
            {c}
          </div>
        ))}
      </div>
    </div>
  );
}
