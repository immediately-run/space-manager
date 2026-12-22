import type { Invite, Member, SpacesModeState } from "@immediately-run/sdk";

const owner: Member = { grantee: "user:u-bill", principal: "user:u-bill", role: "owner", login: "bill" };
export const jack: Member = { grantee: "user:u-jack", principal: "user:u-jack", role: "writer", login: "jack" };
export const members = [{ ...owner, self: true }, jack];
export const sam: Invite = {
  spaceId: "s1", uid: "u-sam", role: "reader", owner: "u-bill", invitedBy: "u-bill", login: "sam",
};
export const peopleMode: SpacesModeState = {
  route: { spaceId: "s1", activity: "people" },
  space: { id: "s1", role: "owner", kind: "shared", name: "Finance", root: null },
};
