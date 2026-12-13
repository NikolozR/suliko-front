"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";

import { setUserTier } from "@/features/adminTiers/services/adminTiersService";
import { deleteUser, sendPasswordResetEmail, setUserBalance } from "@/features/auth/services/userService";
import { TIERS, tierFromApi, type Tier } from "@/shared/entitlements";

import { adminApi, keys, type UserOverview } from "./api";
import { ago, dateTime, day, fullName, jobStatus, money, nf, status, tierLabel } from "./format";
import { invalidate, useAdminQuery, useConsole } from "./store";
import { Avatar, ErrorLine, Loading, Pill } from "./ui";

const BUTTON =
  "border-border hover:bg-accent inline-flex h-9 items-center justify-center rounded-md border px-3 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50 pointer-coarse:h-11";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-border border-b px-5 py-4">
      <h3 className="text-muted-foreground mb-2.5 text-sm font-semibold">{title}</h3>
      {children}
    </section>
  );
}

function CopyRow({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="m-0 min-w-0 break-words">{value || <span className="text-muted-foreground">None</span>}</dd>
      {value ? (
        <button
          type="button"
          className="text-suliko-default-color px-1 text-[13px] hover:underline"
          onClick={() =>
            navigator.clipboard.writeText(value).then(
              () => toast.success(`${label} copied`),
              () => toast.error("The browser did not allow copying"),
            )
          }
        >
          Copy
        </button>
      ) : (
        <span />
      )}
    </>
  );
}

function Actions({ data, onChanged, onDeleted }: { data: UserOverview; onChanged: () => void; onDeleted: () => void }) {
  const u = data.user;
  const name = fullName(u);
  const [mode, setMode] = useState<"none" | "pages" | "tier" | "delete">("none");
  const [pages, setPages] = useState("10");
  const [tier, setTier] = useState<Tier>(tierFromApi(u.tier) ?? "free");
  const [busy, setBusy] = useState(false);
  const add = Number.parseInt(pages, 10);
  const after = Number.isFinite(add) ? Math.max(0, Math.floor(u.balance) + add) : null;

  const run = async (work: () => Promise<unknown>, done: string) => {
    setBusy(true);
    try {
      await work();
      toast.success(done);
      setMode("none");
      onChanged();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "That did not work");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={BUTTON} onClick={() => setMode(mode === "pages" ? "none" : "pages")}>
          Add pages
        </button>
        <button type="button" className={BUTTON} onClick={() => setMode(mode === "tier" ? "none" : "tier")}>
          Change tier
        </button>
        <button
          type="button"
          className={BUTTON}
          disabled={!u.email || busy}
          title={u.email ? `Email a new password to ${u.email}` : "Signed up by phone: there is no email to send to"}
          onClick={() =>
            run(async () => {
              const to = await sendPasswordResetEmail(u.id);
              return to;
            }, `A new password was emailed to ${u.email}`)
          }
        >
          Send password reset
        </button>
        <button
          type="button"
          className={`${BUTTON} text-destructive border-destructive/40`}
          onClick={() => setMode(mode === "delete" ? "none" : "delete")}
        >
          Delete account
        </button>
      </div>

      {mode === "pages" && (
        <form
          className="mt-3 flex flex-wrap items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (after === null) return;
            void run(() => setUserBalance(u.id, after), `${name} now has ${after} pages`);
          }}
        >
          <label htmlFor="drawer-pages" className="text-muted-foreground text-sm">
            Pages to add
          </label>
          <input
            id="drawer-pages"
            type="number"
            inputMode="numeric"
            value={pages}
            onChange={(event) => setPages(event.target.value)}
            className="border-border bg-background h-9 w-24 rounded-md border px-2 text-base pointer-coarse:h-11"
          />
          <span className="text-muted-foreground text-sm">{after === null ? "" : `${nf(u.balance)} becomes ${after}`}</span>
          <button type="submit" disabled={busy || after === null} className={`${BUTTON} bg-suliko-default-color border-transparent text-white hover:opacity-90`}>
            Save
          </button>
        </form>
      )}

      {mode === "tier" && (
        <form
          className="mt-3 flex flex-wrap items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            void run(() => setUserTier(u.id, tier), `${name} is now on ${tierLabel(tier)}`);
          }}
        >
          <label htmlFor="drawer-tier" className="sr-only">
            New tier
          </label>
          <select
            id="drawer-tier"
            value={tier}
            onChange={(event) => setTier(event.target.value as Tier)}
            className="border-border bg-background h-9 rounded-md border px-2 text-base pointer-coarse:h-11"
          >
            {TIERS.map((t) => (
              <option key={t} value={t}>
                {tierLabel(t)}
              </option>
            ))}
          </select>
          <button type="submit" disabled={busy} className={`${BUTTON} bg-suliko-default-color border-transparent text-white hover:opacity-90`}>
            Save
          </button>
        </form>
      )}

      {mode === "delete" && (
        <div className="border-destructive/40 bg-destructive/5 mt-3 rounded-md border p-3 text-sm">
          <p className="mb-2">
            Delete {name}? Their {nf(u.balance)} pages, {data.payments.length} payments on record and {nf(data.translations)} translations
            go with the account. This cannot be undone.
          </p>
          <div className="flex gap-2">
            <button type="button" className={BUTTON} onClick={() => setMode("none")}>
              Keep the account
            </button>
            <button
              type="button"
              disabled={busy}
              className={`${BUTTON} bg-destructive border-transparent text-white`}
              onClick={async () => {
                setBusy(true);
                try {
                  await deleteUser(u.id);
                  toast.success(`${name} was deleted`);
                  onDeleted();
                } catch (error) {
                  toast.error(error instanceof Error ? error.message : "The account was not deleted");
                } finally {
                  setBusy(false);
                }
              }}
            >
              Delete account
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function Body({ id }: { id: string }) {
  const bump = useConsole((s) => s.bump);
  const close = useConsole((s) => s.closeUser);
  const openUser = useConsole((s) => s.openUser);
  const { data, error, loading } = useAdminQuery(keys.overview(id), () => adminApi.overview(id));

  const changed = () => {
    invalidate(keys.overview(id), "users:", "summary:", "attention:");
    bump();
  };

  if (loading || !data)
    return (
      <>
        <Dialog.Title className="sr-only">User</Dialog.Title>
        {loading ? <Loading rows={8} /> : <ErrorLine error={error ?? new Error("This user could not be loaded.")} />}
      </>
    );

  const u = data.user;
  const name = fullName(u);
  const timeline = [
    ...data.payments.map((p) => {
      const [word, tone] = status(p.status);
      return {
        at: p.createdAt,
        text: (
          <>
            Payment <Pill tone={tone}>{word}</Pill>
            {p.reason && <span className="text-destructive ml-1.5">{p.reason}</span>}
          </>
        ),
        right: money(p.amount, p.currency),
      };
    }),
    ...data.history.map((h) => ({
      at: h.at,
      text: (
        <>
          Translation, {h.kind} {!h.success && <Pill tone="bad">Failed</Pill>}
        </>
      ),
      right: `${h.pages} p.`,
    })),
  ]
    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
    .slice(0, 20);

  return (
    <>
      <div className="bg-card border-border sticky top-0 z-[1] flex items-start gap-3 border-b px-5 py-4">
        <Avatar name={name} size={42} />
        <div className="min-w-0">
          <Dialog.Title className="text-xl leading-tight font-bold">{name}</Dialog.Title>
          <Dialog.Description className="text-muted-foreground text-[13.5px]">
            {tierLabel(u.tier)} · {u.signIn} sign-in · since {day(u.createdAt)}
            {u.isInternal && " · our account"}
          </Dialog.Description>
        </div>
        <Dialog.Close className="border-border hover:bg-accent ml-auto grid size-9 flex-none place-items-center rounded-md border pointer-coarse:size-11" aria-label="Close">
          ✕
        </Dialog.Close>
      </div>

      <section className="border-border grid grid-cols-2 gap-2.5 border-b px-5 py-4">
        {[
          ["Pages left", nf(u.balance)],
          ["Paid, all time", money(u.paidGel)],
          ["Translations", nf(data.translations)],
          ["Last active", ago(u.lastActivityAt)],
        ].map(([label, value]) => (
          <div key={label} className="bg-muted/60 rounded-lg px-3 py-2.5">
            <div className="text-muted-foreground text-[13px]">{label}</div>
            <div className="text-lg font-semibold tabular-nums">{value}</div>
          </div>
        ))}
        {data.balanceExpiresAt && (
          <p className="text-muted-foreground col-span-2 text-[13px]">Pages lapse {day(data.balanceExpiresAt)}.</p>
        )}
      </section>

      <Section title="Contact">
        <dl className="grid grid-cols-[96px_minmax(0,1fr)_auto] items-center gap-x-2.5 gap-y-1.5 text-sm">
          <CopyRow label="Phone" value={u.phoneNumber} />
          <CopyRow label="Email" value={u.email} />
          <CopyRow label="Sign-in name" value={u.userName} />
          <CopyRow label="User id" value={u.id} />
          <dt className="text-muted-foreground">Referral</dt>
          <dd className="m-0">
            {u.referralCode ?? "None"}
            {data.referredBy && (
              <>
                {" "}
                · invited by{" "}
                <button type="button" className="text-suliko-default-color hover:underline" onClick={() => openUser(data.referredBy!.id)}>
                  {data.referredBy.name}
                </button>
              </>
            )}
            {data.invited > 0 && ` · invited ${data.invited}`}
          </dd>
          <span />
        </dl>
      </Section>

      <Section title="Actions">
        <Actions
          data={data}
          onChanged={changed}
          onDeleted={() => {
            invalidate("users:", "summary:", "attention:");
            close();
            bump();
          }}
        />
      </Section>

      {data.jobs.length > 0 && (
        <Section title="This week's files">
          <ul className="space-y-1.5 text-sm">
            {data.jobs.map((j) => {
              const [word, tone] = jobStatus(j.status);
              return (
                <li key={j.jobId} className="flex items-baseline gap-2">
                  <span className="text-muted-foreground w-24 flex-none text-[13px]">{dateTime(j.createdAt)}</span>
                  <span className="min-w-0 flex-1 truncate">{j.fileName ?? j.fileType}</span>
                  <Pill tone={tone}>{word}</Pill>
                </li>
              );
            })}
          </ul>
          {data.jobs.some((j) => j.error) && (
            <p className="text-destructive mt-2 text-[13px]">{data.jobs.find((j) => j.error)?.error}</p>
          )}
        </Section>
      )}

      <Section title="Activity">
        {timeline.length === 0 ? (
          <p className="text-muted-foreground text-sm">No payments or translations yet.</p>
        ) : (
          <ul className="text-sm">
            {timeline.map((t, i) => (
              <li key={i} className="border-border flex gap-2.5 border-b border-dashed py-1.5 last:border-0">
                <time className="text-muted-foreground w-16 flex-none text-[13px]">{day(t.at)}</time>
                <span className="min-w-0 flex-1">{t.text}</span>
                <span className="tabular-nums whitespace-nowrap">{t.right}</span>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </>
  );
}

/** The user drawer: one person's figures, contact, actions and history, over any console screen. */
export function UserDrawer() {
  const id = useConsole((s) => s.userId);
  const close = useConsole((s) => s.closeUser);
  // Keep the last id while the drawer slides out.
  const [shown, setShown] = useState(id);
  useEffect(() => {
    if (id) setShown(id);
  }, [id]);

  return (
    <Dialog.Root open={id !== null} onOpenChange={(open) => !open && close()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[55] bg-black/30 data-[state=open]:animate-in data-[state=open]:fade-in-0 motion-reduce:animate-none" />
        <Dialog.Content
          aria-describedby={undefined}
          className="bg-card border-border fixed top-0 right-0 z-[56] h-full w-[min(480px,100%)] overflow-auto border-l shadow-2xl outline-none data-[state=open]:animate-in data-[state=open]:slide-in-from-right motion-reduce:animate-none"
        >
          {shown && <Body key={shown} id={shown} />}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
