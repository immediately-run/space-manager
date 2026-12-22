import type { Invite, Member, Role } from "@immediately-run/sdk";
import { COPY } from "../data/copy";
import { uidOf } from "./display";

export const ROLES: readonly Role[] = ["owner", "writer", "reader"];

// Optional host annotation on the members reply; no auth identity grant is needed.
export type ViewerMember = Member & { self?: boolean };

export function memberRows(members: readonly Member[], pending: readonly Invite[], selfUid?: string) {
  const byUid = new Map(members.map((member) => [uidOf(member.grantee), member]));
  const offers = new Map(pending.map((invite) => [invite.uid, invite]));
  return {
    members: Array.from(byUid, ([uid, member]) => ({ uid, member, self: uid === selfUid })),
    pending: Array.from(offers.values()).filter((invite) => !byUid.has(invite.uid)),
  };
}

export const canAdminister = (role: Role | undefined): boolean => role === "owner";

export function isLastOwner(member: Member, members: readonly Member[]): boolean {
  return member.role === "owner" && !members.some((m) => m.role === "owner" && m.grantee !== member.grantee);
}

export function inviteErrorCopy(code: string | undefined, handle: string): string {
  switch (code) {
    case "not-found": return COPY.noUser(handle);
    case "quota-exceeded": return COPY.inviteQuota;
    case "forbidden": return COPY.forbidden;
    default: return COPY.inviteFailed;
  }
}
