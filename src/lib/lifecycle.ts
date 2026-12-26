// What a reader may do to a space as a whole (leave, delete, rename), and where such a
// write stands. The rules live here only: the row menu and Settings ask `lifecycleActions`.
import type { SpaceInfo } from "@immediately-run/sdk";
import type { MAX_SPACE_NAME_LENGTH as PlatformNameLimit } from "@immediately-run/platform-constants";
import { COPY } from "../data/copy";
import { spaceName } from "./display";
import { sortInventory } from "./inventory";

// The package entry has a CommonJS cycle the sandbox rejects. Its declaration
// is a literal type, so a change to the platform limit fails the build here.
const MAX_SPACE_NAME_LENGTH: typeof PlatformNameLimit = 120;

export type LifecycleAction = "leave" | "delete" | "rename";
/** The two that take the space away, each behind an inline confirm. */
export type Removal = Exclude<LifecycleAction, "rename">;

/**
 * The actions the host will allow. The anchor owner (the space's creator) cannot leave, only
 * delete; any other owner can do both. When either uid is unknown an owner is taken for the
 * anchor, so the reader is never offered a Leave that the host would refuse.
 */
export function lifecycleActions({ role, owner }: Pick<SpaceInfo, "role" | "owner">, uid?: string): LifecycleAction[] {
  if (role === undefined) return [];
  if (role !== "owner") return ["leave"];
  const anchor = owner === undefined || uid === undefined || owner === uid;
  return anchor ? ["delete", "rename"] : ["leave", "delete", "rename"];
}

export const removalsOf = (actions: readonly LifecycleAction[]): Removal[] =>
  actions.filter((action): action is Removal => action !== "rename");

/** Why a name cannot be sent, or null when it can. The host trims before it measures. */
export function renameError(name: string): string | null {
  const length = name.trim().length;
  if (length === 0) return COPY.nameEmpty;
  return length > MAX_SPACE_NAME_LENGTH ? COPY.nameTooLong(MAX_SPACE_NAME_LENGTH) : null;
}

/** The line for a refused write, or null when the reader backed out of it. */
export function lifecycleFailure(action: LifecycleAction | "restore", code: string | undefined): string | null {
  const failed = COPY.lifecycleFailed[action];
  switch (code) {
    case "cancelled": return null;
    case "forbidden": return `${failed} ${COPY.forbidden}`;
    case "auth-required": return `${failed} ${COPY.signedOut}`;
    case "owner-lockout": return `${failed} ${COPY.ownerLockout}`;
    default: return failed;
  }
}

/** What came of a removal. `unclear` is any answer that does not say the space is still there: after
 *  a timeout, for one, the host may yet take it away. */
export type RemovalOutcome = "done" | "refused" | "unclear";

/** The codes with which the host says no, or the reader backs out, before anything is written. */
const REFUSALS: readonly (string | undefined)[] = ["cancelled", "forbidden", "auth-required", "owner-lockout"];

export const removalOutcome = (code: string | undefined): RemovalOutcome => (REFUSALS.includes(code) ? "refused" : "unclear");

/** Where a removal stands. `space` is what the surface held, so the row outlives a reload. */
export type Lifecycle<T> =
  | { status: "pending"; action: Removal; space: T }
  | { status: "failed"; line: string }
  | { status: "deleted" | "restoring"; space: T; line?: string }
  | { status: "gone"; line: string };

export type Lifecycles<T> = Readonly<Record<string, Lifecycle<T> | undefined>>;

/** The sentence an entry puts on screen, if it has one. */
export function shownLine<T extends { name?: string }>(entry: Lifecycle<T> | undefined): string | undefined {
  if (entry?.status === "deleted") return entry.line ?? COPY.deleted(spaceName(entry.space.name));
  return entry?.status === "failed" ? entry.line : undefined;
}

/** The listed spaces, and those a reload dropped while their removal or its undo is still open. */
export function withRemovals<T extends SpaceInfo>(spaces: readonly T[], lifecycles: Lifecycles<T>): T[] {
  const listed = new Set(spaces.map((space) => space.spaceId));
  const held = Object.values(lifecycles).flatMap((entry) =>
    entry && "space" in entry && !listed.has(entry.space.spaceId) ? [entry.space] : []);
  return sortInventory([...spaces, ...held]);
}
