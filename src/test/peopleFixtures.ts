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
/** Another space the reader also owns, with nobody selected. */
export const otherMode: SpacesModeState = {
  route: { spaceId: "s2", activity: "people" },
  space: { id: "s2", role: "owner", kind: "shared", name: "Legal", root: null },
};
/** A promise the test settles by hand. */
export function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}
