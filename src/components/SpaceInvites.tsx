import { useId, useRef, useState, type FormEvent } from "react";
import { inviteToSpace, listPendingInvites, revokeInvite, type Invite, type Member, type Role } from "@immediately-run/sdk";
import { COPY } from "../data/copy";
import { usePeopleList } from "../hooks/usePeopleList";
import { codeOf, labelOf, uidOf } from "../lib/display";
import { hasLogin, inviteErrorCopy, memberRows } from "../lib/people";
import RoleSelect from "./RoleSelect";

export default function SpaceInvites({ spaceId, members, reloadMembers, self, announce }: {
  spaceId: string;
  members: Member[];
  reloadMembers: () => Promise<Member[]>;
  self?: Member;
  announce: (message: string) => void;
}) {
  const heading = useId();
  const formError = useId();
  const handleInput = useRef<HTMLInputElement>(null);
  const { list, reload, settle } = usePeopleList(listPendingInvites, spaceId);
  const [handle, setHandle] = useState("");
  const [role, setRole] = useState<Role>("writer");
  const [sending, setSending] = useState<string | null>(null);
  const [revoking, setRevoking] = useState<string | null>(null);
  const [error, setError] = useState("");
  const target = handle.trim().replace(/^@/, "");
  const busy = sending !== null || revoking !== null;
  const { pending } = memberRows(members, list.status === "ready" ? list.rows : [], self && uidOf(self.grantee));
  const labelForUid = (uid: string) => {
    const member = members.find((m) => uidOf(m.grantee) === uid);
    return member ? labelOf(member) : `#${uid}`;
  };

  const refuse = (line: string) => {
    setError(line);
    setSending(null);
    announce(line);
    handleInput.current?.focus();
  };

  const onInvite = async (e: FormEvent) => {
    e.preventDefault();
    if (!target || busy || list.status === "loading") return;
    setError("");
    setSending(target);
    try {
      // The row may be out of date (removed in the member pane), so look again before refusing.
      if (hasLogin(members, target) && hasLogin(await reloadMembers(), target)) {
        refuse(COPY.alreadyMember(target));
        return;
      }
      await inviteToSpace(spaceId, target, role);
    } catch (e) {
      refuse(inviteErrorCopy(codeOf(e), target));
      return;
    }
    setHandle("");
    // The pinned SDK returns void. Only the pending list can supply the new offer's uid.
    try {
      await reload();
      announce(COPY.invited);
    } catch {
      announce(`${COPY.invited} ${COPY.pendingFailed}`);
    } finally {
      setSending(null);
      handleInput.current?.focus();
    }
  };

  const revoke = async (invite: Invite) => {
    if (busy) return;
    setError("");
    setRevoking(invite.uid);
    try {
      await revokeInvite(spaceId, invite.uid);
      settle((rows) => rows.filter((row) => row.uid !== invite.uid));
      announce(COPY.revoked);
      handleInput.current?.focus();
    } catch {
      setError(COPY.revokeFailed);
      announce(COPY.revokeFailed);
    } finally {
      setRevoking(null);
    }
  };

  // An idempotent reinvite of a visible handle shouldn't draw a duplicate row.
  const hasHandle = sending !== null && hasLogin([...members, ...pending], sending);
  return (
    <section className="people-invites" aria-labelledby={heading}>
      <h3 id={heading}>{COPY.inviteByHandle}</h3>
      <form className="people-form" onSubmit={(e) => void onInvite(e)}>
        <label>{COPY.handle}
          <input ref={handleInput} value={handle} readOnly={sending !== null} autoComplete="off"
            aria-describedby={error ? formError : undefined} onChange={(e) => { setHandle(e.target.value); setError(""); }} />
        </label>
        <label>{COPY.role}<RoleSelect value={role} onRole={setRole} disabled={sending !== null} /></label>
        <button type="submit" className="btn" disabled={!target || busy || list.status === "loading"}>
          {sending ? COPY.inviting : COPY.invite}
        </button>
      </form>
      {error && <p className="people-message" id={formError}>{error}</p>}
      {(list.status === "failed" || (list.status === "ready" && list.stale)) && <p className="people-message">{COPY.pendingFailed}</p>}
      {(pending.length > 0 || (sending && !hasHandle)) && (
        <>
          <h3>{COPY.pendingInvites}</h3>
          <ul className="people-pending">
            {pending.map((invite) => (
              <li key={invite.uid} aria-busy={revoking === invite.uid || undefined}>
                <span>{invite.login ? `@${invite.login}` : `#${invite.uid}`} · {COPY.invitedBy(labelForUid(invite.invitedBy))}</span>
                <button type="button" className="btn-ghost" disabled={busy} onClick={() => void revoke(invite)}>
                  {revoking === invite.uid ? COPY.revoking : COPY.revoke}
                </button>
              </li>
            ))}
            {sending && !hasHandle && <li aria-busy="true">@{sending} · {COPY.inviting}</li>}
          </ul>
        </>
      )}
    </section>
  );
}
