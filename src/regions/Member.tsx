import { useEffect, useId, useRef, useState, type RefObject } from "react";
import { getSpaceMembers, navigateSpaces, setSpaceRole, unshareSpace, useSpacesMode, type Member, type Role, type SpacesModeState } from "@immediately-run/sdk";
import InlineConfirm from "../components/InlineConfirm";
import LiveRegion from "../components/LiveRegion";
import MemberAvatar from "../components/MemberAvatar";
import RoleChip from "../components/RoleChip";
import RoleSelect from "../components/RoleSelect";
import RowMenu from "../components/RowMenu";
import { COPY } from "../data/copy";
import { usePeopleList } from "../hooks/usePeopleList";
import { useAnnounce } from "../lib/announce";
import { codeOf, labelOf, uidOf } from "../lib/display";
import { canAdminister, isLastOwner, type ViewerMember } from "../lib/people";
import "./People.css";

export default function MemberPane() {
  const mode = useSpacesMode();
  return mode?.route.spaceId
    ? <MemberSpace key={mode.route.spaceId} spaceId={mode.route.spaceId} mode={mode} />
    : <p className="people">{COPY.pickMember}</p>;
}

function MemberSpace({ spaceId, mode }: { spaceId: string; mode: SpacesModeState }) {
  // Reloaded with the selection, like the panel's list, so a member it lists is found here too.
  const { list, settle } = usePeopleList<ViewerMember>(getSpaceMembers, spaceId, mode.route.member);
  const { announcement, announce } = useAnnounce();
  const [write, setWrite] = useState<{ uid: string; role?: Role } | null>(null);
  const [error, setError] = useState<{ uid: string; text: string } | null>(null);
  const pane = useRef<HTMLElement>(null);
  const shown = useRef(mode.route.member);
  useEffect(() => { shown.current = mode.route.member; }, [mode.route.member]);
  const members = list.status === "ready" ? list.rows : [];
  const member = members.find((m) => uidOf(m.grantee) === mode.route.member);
  const space = mode.space?.id === spaceId ? mode.space : null;
  // Render the result of changing one's own role even before the host's route push.
  const owner = canAdminister(space?.role) && canAdminister(members.find((m) => m.self)?.role ?? space?.role);

  const update = async (uid: string, role?: Role) => {
    if (write) return;
    setWrite({ uid, role });
    setError(null);
    // The control that started this is about to be disabled or unmounted; hold focus here.
    pane.current?.focus();
    try {
      if (role) await setSpaceRole(spaceId, uid, role);
      else await unshareSpace(spaceId, uid);
      settle((rows) => role
        ? rows.map((m) => uidOf(m.grantee) === uid ? { ...m, role } : m)
        : rows.filter((m) => uidOf(m.grantee) !== uid));
      announce(role ? COPY.roleChanged : COPY.removed);
      if (!role && shown.current === uid) {
        // If the host refuses, the pane still shows no selection; only the panel stays behind.
        navigateSpaces({ spaceId, activity: "people" }).catch(() => {});
      }
    } catch (e) {
      const text = codeOf(e) === "owner-lockout" ? COPY.ownerLockout : role ? COPY.roleFailed : COPY.removeFailed;
      setError({ uid, text });
      announce(text);
    } finally {
      setWrite(null);
    }
  };

  return (
    <section className="people member-pane" ref={pane} tabIndex={-1} aria-label={COPY.peopleHeading}>
      {!member ? (
        <p>{!mode.route.member ? COPY.pickMember : list.status === "failed" ? COPY.membersFailed
          : list.status === "loading" ? COPY.loading : COPY.pickMember}</p>
      ) : (
        <MemberDetails key={member.grantee} member={member} pane={pane}
          admin={{ owner, canSetRole: space?.kind === "shared", locked: isLastOwner(member, members) }}
          write={write && { current: write.uid === mode.route.member, role: write.uid === mode.route.member ? write.role : undefined }}
          error={error?.uid === mode.route.member ? error?.text : undefined}
          onWrite={(role) => void update(uidOf(member.grantee), role)} />
      )}
      <LiveRegion {...announcement} />
    </section>
  );
}

function MemberDetails({ member, pane, admin, write, error, onWrite }: {
  member: Member;
  pane: RefObject<HTMLElement | null>;
  admin: { owner: boolean; canSetRole: boolean; locked: boolean };
  write: { current: boolean; role?: Role } | null;
  error?: string;
  onWrite: (role?: Role) => void;
}) {
  const [confirm, setConfirm] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const roleSelect = useRef<HTMLSelectElement>(null);
  const returnTo = useRef<RefObject<HTMLElement | null>>(null);
  const settled = write === null;
  // Give focus back to the control that wrote, unless the reader has moved on.
  useEffect(() => {
    if (!settled || !returnTo.current) return;
    const control = returnTo.current.current;
    returnTo.current = null;
    if (document.hasFocus() && document.activeElement === pane.current) control?.focus();
  }, [settled, pane]);
  const reasonId = useId();
  const label = labelOf(member);
  const locked = admin.locked ? COPY.ownerLockout : undefined;
  const cancel = () => {
    setConfirm(false);
    menuButton.current?.focus();
  };

  return (
    <div aria-busy={write?.current || undefined}>
      <header className="member-heading">
        <MemberAvatar member={member} />
        <h2 className="people-name">{label}</h2>
        {admin.owner && (
          <RowMenu label={COPY.memberActions} buttonRef={menuButton} disabled={write !== null} items={[
            { id: "remove", label: COPY.removeFromSpace, onSelect: () => setConfirm(true), disabled: admin.locked, reason: locked },
          ]} />
        )}
      </header>
      {admin.owner && (admin.canSetRole || admin.locked) ? (
        <>
          <label className="member-role">{COPY.role}
            <RoleSelect value={write?.role ?? member.role} disabled={Boolean(locked || write)}
              aria-describedby={locked ? reasonId : undefined} ref={roleSelect}
              onRole={(role) => { returnTo.current = roleSelect; onWrite(role); }} />
          </label>
          {locked && <p id={reasonId} className="people-message">{locked}</p>}
        </>
      ) : <RoleChip roleLabel={member.role} />}
      {confirm && admin.owner && !admin.locked && write === null && (
        <InlineConfirm question={COPY.removeQuestion(label)} confirmLabel={COPY.remove}
          onCancel={cancel} onConfirm={() => { setConfirm(false); returnTo.current = menuButton; onWrite(); }} />
      )}
      {error && <p className="people-message">{error}</p>}
    </div>
  );
}
