import { useId, useState, type KeyboardEvent } from "react";
import { getSpaceMembers, navigateSpaces, useSpacesMode, type SpacesModeState } from "@immediately-run/sdk";
import LiveRegion from "../components/LiveRegion";
import MemberAvatar from "../components/MemberAvatar";
import RoleChip from "../components/RoleChip";
import SpaceInvites from "../components/SpaceInvites";
import { COPY } from "../data/copy";
import { usePeopleList } from "../hooks/usePeopleList";
import { useAnnounce } from "../lib/announce";
import { labelOf, uidOf } from "../lib/display";
import { activeOption, nextActiveIndex } from "../lib/inventory";
import { canAdminister, memberRows, type ViewerMember } from "../lib/people";
import "./People.css";

export default function People() {
  const mode = useSpacesMode();
  return mode?.route.spaceId ? <PeoplePanel key={mode.route.spaceId} spaceId={mode.route.spaceId} mode={mode} /> : null;
}

function PeoplePanel({ spaceId, mode }: { spaceId: string; mode: SpacesModeState }) {
  // The member pane writes in its own frame, and the two share only the route: a change of
  // selection (a removal clears it) is what tells this list to look again.
  const { list, reload } = usePeopleList<ViewerMember>(getSpaceMembers, spaceId, mode.route.member);
  const { announcement, announce } = useAnnounce();
  const [active, setActive] = useState<number | null>(null);
  const id = useId();
  const members = list.status === "ready" ? list.rows : [];
  const self = members.find((member) => member.self === true);
  const { members: rows } = memberRows(members, [], self && uidOf(self.grantee));
  const selected = rows.findIndex(({ uid }) => uid === mode.route.member);
  const index = activeOption(rows.length, selected, active);
  const optionId = (i: number) => `${id}-opt-${i}`;
  const go = (uid: string) => {
    void navigateSpaces({ spaceId, activity: "people", member: uid }).catch(() => announce(COPY.openMemberFailed));
  };
  const onKeyDown = (e: KeyboardEvent<HTMLUListElement>) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      go(rows[index].uid);
      return;
    }
    const next = nextActiveIndex(e.key, index, rows.length);
    if (next !== null) {
      e.preventDefault();
      setActive(next);
    }
  };
  const space = mode.space?.id === spaceId ? mode.space : null;

  return (
    <section className="people" aria-labelledby={`${id}-heading`}>
      <header>
        <span className="tag">{COPY.peopleEyebrow}</span>
        <h2 id={`${id}-heading`}>{COPY.peopleHeading}</h2>
      </header>
      {list.status === "loading" && <p className="people-message" aria-busy="true">{COPY.loading}</p>}
      {(list.status === "failed" || (list.status === "ready" && list.stale)) && <p className="people-message">{COPY.membersFailed}</p>}
      {list.status === "ready" && rows.length === 0 && <p className="people-message">{COPY.peopleEmpty}</p>}
      {rows.length > 0 && (
        <ul className="people-list" role="listbox" tabIndex={0} aria-labelledby={`${id}-heading`}
          aria-activedescendant={optionId(index)} onKeyDown={onKeyDown} onBlur={() => setActive(null)}>
          {rows.map((row, i) => (
            <li className="people-row" key={row.uid} id={optionId(i)} role="option" aria-selected={i === selected}
              data-active={i === index || undefined} onClick={(e) => {
                e.currentTarget.parentElement?.focus();
                setActive(i);
                go(row.uid);
              }}>
              <MemberAvatar member={row.member} />
              <span className="people-name">{labelOf(row.member)}</span>
              <RoleChip roleLabel={row.member.role} />
              {row.self && <em>{COPY.you}</em>}
            </li>
          ))}
        </ul>
      )}
      {/* A private space is converted in Settings. Offering it here waits for R3-1447's host confirmation. */}
      {space?.kind === "shared" && canAdminister(space.role) && (
        <SpaceInvites spaceId={spaceId} members={members} reloadMembers={reload} self={self} announce={announce} />
      )}
      <LiveRegion {...announcement} />
    </section>
  );
}
