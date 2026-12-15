import { fetchWithAuth } from "@/features/chatHistory/services/chatService";

export interface TeamMember {
  userId: string;
  name: string;
  status: "Active" | "Invited";
  isOwner: boolean;
}

export interface Team {
  id: string;
  name: string;
  isOwner: boolean;
  members: TeamMember[];
}

export interface TeamInvitation {
  teamId: string;
  teamName: string;
  ownerName: string;
}

export interface MyTeam {
  team: Team | null;
  invitations: TeamInvitation[];
  you: string;
}

export class TeamError extends Error {
  constructor(public readonly code: string) {
    super(code);
  }
}

async function call(path: string, init?: RequestInit): Promise<Record<string, unknown>> {
  const response = await fetchWithAuth(`/library/team${path}`, init);
  if (response.status === 401) throw new Error("401 Unauthorized");
  const data = (await response.json().catch(() => null)) as { success?: boolean; code?: string } | null;
  if (!response.ok || !data?.success) throw new TeamError(data?.code ?? "failed");
  return data as Record<string, unknown>;
}

const json = (body: unknown): RequestInit => ({
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

export async function getMyTeam(): Promise<MyTeam> {
  const data = await call("");
  return { team: (data.team as Team | null) ?? null, invitations: (data.invitations as TeamInvitation[]) ?? [], you: String(data.you ?? "") };
}

export const createTeam = (name: string) => call("", json({ name }));
export const inviteToTeam = (identifier: string) => call("/members", json({ identifier }));
export const removeFromTeam = (userId: string) => call(`/members/${encodeURIComponent(userId)}`, { method: "DELETE" });
export const acceptInvitation = (teamId: string) => call(`/invitations/${encodeURIComponent(teamId)}/accept`, { method: "POST" });
export const declineInvitation = (teamId: string) => call(`/invitations/${encodeURIComponent(teamId)}/decline`, { method: "POST" });
export const deleteTeam = () => call("", { method: "DELETE" });
