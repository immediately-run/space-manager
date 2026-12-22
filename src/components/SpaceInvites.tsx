import { useId, useRef, useState, type FormEvent } from "react";
import { inviteToSpace, listPendingInvites, revokeInvite, type Invite, type Member, type Role } from "@immediately-run/sdk";
import { COPY } from "../data/copy";
import { usePeopleList } from "../hooks/usePeopleList";
import { codeOf, labelOf, uidOf } from "../lib/display";
import { inviteErrorCopy, memberRows } from "../lib/people";
import RoleSelect from "./RoleSelect";

export default function SpaceInvites({ spaceId, members, self, announce }: {
  spaceId: string;
  members: Member[];
  self?: Member;
  announce: (message: string) => void;
}) {
  const heading = useId();
  const formError = useId();
  const handleInput = useRef<HTMLInputElement>(null);
  const [list, setList] = usePeopleList(listPendingInvites, spaceId);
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

  const onInvite = async (e: FormEvent) => {
    e.preventDefault();
    if (!target || busy || list.status === "loading") return;
    setError("");
    setSending(target);
    try {
      await inviteToSpace(spaceId, target, role);
    } catch (e) {
      const line = inviteErrorCopy(codeOf(e), target);
      setError(line);
      setSending(null);
      announce(line);
      handleInput.current?.focus();
      return;
    }
    setHandle("");
    // The pinned SDK returns void. Only the pending list can supply the new offer's uid.
    try {
      setList({ status: "ready", rows: await listPendingInvites(spaceId) });
      announce(COPY.invited);
    } catch {
      setList({ status: "failed" });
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
      setList((prev) => prev.status === "ready"
        ? { status: "ready", rows: prev.rows.filter((row) => row.uid !== invite.uid) }
        : prev);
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
  const hasHandle = sending !== null && [...members, ...pending].some((row) => row.login?.toLowerCase() === sending.toLowerCase());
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
      {list.status === "failed" && <p className="people-message">{COPY.pendingFailed}</p>}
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
