"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2, UserMinus, Users } from "lucide-react";
import toast from "react-hot-toast";
import { Button } from "@/features/ui/components/ui/button";
import { Input } from "@/features/ui/components/ui/input";
import { ConfirmDialog } from "@/features/ui/components/ui/confirm-dialog";
import {
  TeamError,
  acceptInvitation,
  createTeam,
  declineInvitation,
  deleteTeam,
  inviteToTeam,
  removeFromTeam,
  type MyTeam,
} from "./teamService";

interface Props {
  mine: MyTeam;
  /** Called after anything changed: the page loads the team and the list again. */
  onChanged: () => void;
}

/** The person's library team: create one, invite people (they accept), see who is in, leave or delete it. */
export default function LibraryTeam({ mine, onChanged }: Props) {
  const t = useTranslations("Library");
  const { team, invitations, you } = mine;
  const [name, setName] = useState("");
  const [who, setWho] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<"delete" | "leave" | null>(null);

  const run = async (action: () => Promise<unknown>, done?: string) => {
    setBusy(true);
    try {
      await action();
      if (done) toast.success(done);
      onChanged();
    } catch (error) {
      const code = error instanceof TeamError ? error.code : "failed";
      toast.error(t(`teamError.${["no_such_person", "already_in_team", "too_many", "owner_only", "no_invitation_or_in_team", "empty_or_in_team"].includes(code) ? code : "failed"}`));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-label={t("teamTitle")} className="space-y-3 rounded-xl border border-border bg-card p-4">
      <h2 className="flex items-center gap-2 text-sm font-semibold">
        <Users className="h-4 w-4" aria-hidden />
        {t("teamTitle")}
      </h2>

      {invitations.length > 0 && (
        <ul className="space-y-2">
          {invitations.map((invite) => (
            <li key={invite.teamId} className="flex flex-wrap items-center gap-2 rounded-lg border border-sky-300/60 bg-sky-500/5 p-2 text-sm">
              <span className="min-w-0 flex-1">{t("invitedBy", { team: invite.teamName, owner: invite.ownerName })}</span>
              <Button type="button" size="sm" disabled={busy || !!team} onClick={() => run(() => acceptInvitation(invite.teamId))} title={team ? t("leaveFirst") : undefined}>
                {t("accept")}
              </Button>
              <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => run(() => declineInvitation(invite.teamId))}>
                {t("decline")}
              </Button>
            </li>
          ))}
        </ul>
      )}

      {!team ? (
        <div className="space-y-2">
          <p className="max-w-prose text-xs text-muted-foreground">{t("teamIntro")}</p>
          <div className="flex flex-wrap items-end gap-2">
            <label className="space-y-1 text-xs text-muted-foreground">
              {t("teamName")}
              <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} className="w-64" />
            </label>
            <Button type="button" disabled={busy || !name.trim()} onClick={() => run(() => createTeam(name), t("teamCreated"))}>
              {busy && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" aria-hidden />}
              {t("teamCreate")}
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-sm">
            <span className="font-medium">{team.name}</span>{" "}
            <span className="text-xs text-muted-foreground">{team.isOwner ? t("youOwn") : t("youAreMember")}</span>
          </p>
          <p className="max-w-prose text-xs text-muted-foreground">{team.isOwner ? t("ownerRights") : t("memberRights")}</p>
          <ul className="divide-y divide-border rounded-lg border border-border">
            {team.members.map((member) => (
              <li key={member.userId} className="flex items-center gap-2 px-3 py-2 text-sm">
                <span className="min-w-0 flex-1 truncate">
                  {member.name}
                  {member.userId === you ? ` (${t("you")})` : ""}
                </span>
                <span className="text-xs text-muted-foreground">
                  {member.isOwner ? t("owner") : member.status === "Invited" ? t("pending") : t("member")}
                </span>
                {team.isOwner && !member.isOwner && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-muted-foreground hover:text-destructive"
                    disabled={busy}
                    onClick={() => run(() => removeFromTeam(member.userId))}
                    aria-label={t("removeMember", { name: member.name })}
                    title={t("removeMember", { name: member.name })}
                  >
                    <UserMinus className="h-4 w-4" aria-hidden />
                  </Button>
                )}
              </li>
            ))}
          </ul>

          {team.isOwner && (
            <div className="flex flex-wrap items-end gap-2">
              <label className="space-y-1 text-xs text-muted-foreground">
                {t("invitePerson")}
                <Input value={who} onChange={(e) => setWho(e.target.value)} placeholder={t("invitePlaceholder")} className="w-64" />
              </label>
              <Button
                type="button"
                variant="outline"
                disabled={busy || !who.trim()}
                onClick={() =>
                  run(async () => {
                    await inviteToTeam(who);
                    setWho("");
                  }, t("invited"))
                }
              >
                {t("invite")}
              </Button>
            </div>
          )}

          <Button type="button" variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={() => setConfirm(team.isOwner ? "delete" : "leave")}>
            {team.isOwner ? t("deleteTeam") : t("leaveTeam")}
          </Button>
        </div>
      )}

      <ConfirmDialog
        open={confirm !== null}
        onOpenChange={(open) => !open && setConfirm(null)}
        title={confirm === "delete" ? t("deleteTeamTitle") : t("leaveTeamTitle")}
        description={confirm === "delete" ? t("deleteTeamText") : t("leaveTeamText")}
        confirmLabel={confirm === "delete" ? t("deleteTeam") : t("leaveTeam")}
        cancelLabel={t("cancel")}
        onConfirm={() => {
          const action = confirm === "delete" ? () => deleteTeam() : () => removeFromTeam(you);
          setConfirm(null);
          void run(action);
        }}
      />
    </section>
  );
}
