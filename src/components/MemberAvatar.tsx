import type { Member } from "@immediately-run/sdk";
import { httpsAvatar, labelOf } from "../lib/display";

export default function MemberAvatar({ member }: { member: Member }) {
  const src = httpsAvatar(member.avatarUrl);
  const initials = Array.from(labelOf(member).slice(1)).slice(0, 2).join("").toUpperCase();
  return src
    ? <img className="people-avatar" src={src} alt="" />
    : <span className="people-avatar" aria-hidden="true">{initials}</span>;
}
