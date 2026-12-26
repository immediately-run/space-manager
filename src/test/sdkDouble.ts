// A controllable stand-in for `@immediately-run/sdk`, shared by every component test:
//
//   vi.mock("@immediately-run/sdk", async () => (await import("../test/sdkDouble")).sdkModule);
//
// The verbs are `vi.fn`s a test programs; the pushed channels (invitations, the spaces
// mode's route) live in `live`, and `push()` simulates a host push that re-renders every
// subscribed hook.
import { useEffect, useReducer } from "react";
import { act } from "@testing-library/react";
import { vi } from "vitest";
import { invoke } from "@immediately-run/sdk/catalog";
import { createMockHost } from "@immediately-run/sdk/testing";
import type {
  GrantRecord,
  Invite,
  Member,
  SandboxMount,
  SpaceInfo,
  SpacesModeState,
  SpacesTarget,
} from "@immediately-run/sdk";

/** The host answers a refusal like any other reply; the SDK is what turns it into an Error. */
type HostReply = { ok: true; data?: unknown } | { ok: false; code: string };
export const answer = (data?: unknown): HostReply => ({ ok: true, data });
export const refuse = (code: string): HostReply => ({ ok: false, code });

export const doubles = {
  listAllSpaces: vi.fn<() => Promise<SpaceInfo[]>>(),
  getSpaceMembers: vi.fn<(spaceId: string) => Promise<Member[]>>(),
  listPendingInvites: vi.fn<(spaceId: string) => Promise<Invite[]>>(),
  inviteToSpace: vi.fn<(spaceId: string, handle: string, role: string) => Promise<void>>(),
  acceptInvite: vi.fn<(spaceId: string) => Promise<void>>(),
  declineInvite: vi.fn<(spaceId: string) => Promise<void>>(),
  revokeInvite: vi.fn<(spaceId: string, uid: string) => Promise<void>>(),
  unshareSpace: vi.fn<(spaceId: string, uid: string) => Promise<void>>(),
  setSpaceRole: vi.fn<(spaceId: string, uid: string, role: string) => Promise<void>>(),
  listGrants: vi.fn<() => Promise<GrantRecord[]>>(),
  revokeGrant: vi.fn<(appKey: string, spaceId: string) => Promise<void>>(),
  createSpace: vi.fn<(opts?: unknown) => Promise<Partial<SandboxMount>>>(),
  navigateSpaces: vi.fn<(target: SpacesTarget) => Promise<void>>(),
  /** What the host answers "connect a source", which the app requests by name: see `answer` and `refuse`. */
  connectSource: vi.fn<(params: unknown[]) => Promise<HostReply>>(),
  convertSpaceToShared: vi.fn<(spaceId: string) => Promise<void>>(),
  leaveSpace: vi.fn<(spaceId: string) => Promise<void>>(),
  deleteSpace: vi.fn<(spaceId: string) => Promise<void>>(),
  restoreSpace: vi.fn<(spaceId: string) => Promise<void>>(),
  renameSpace: vi.fn<(spaceId: string, name: string) => Promise<void>>(),
};

interface Live {
  invites: Invite[];
  mode: SpacesModeState | null;
  region: string | null;
  auth: "signed-in" | "signed-out";
}

export const live: Live = { invites: [], mode: null, region: null, auth: "signed-in" };
const listeners = new Set<() => void>();

function useLive<T>(read: () => T): T {
  const [, force] = useReducer((x: number) => x + 1, 0);
  useEffect(() => {
    listeners.add(force);
    return () => {
      listeners.delete(force);
    };
  }, []);
  return read();
}

/** Simulate a host push on the live channels. */
export const push = (patch: Partial<Live>) =>
  act(() => {
    Object.assign(live, patch);
    listeners.forEach((l) => l());
  });

/** Reset every double to an empty, signed-in host with no spaces-mode route. */
export function resetDoubles() {
  for (const fn of Object.values(doubles)) fn.mockReset();
  Object.assign(live, { invites: [], mode: null, region: null, auth: "signed-in" } satisfies Live);
  doubles.listAllSpaces.mockResolvedValue([]);
  doubles.getSpaceMembers.mockResolvedValue([]);
  doubles.listPendingInvites.mockResolvedValue([]);
  doubles.inviteToSpace.mockResolvedValue(undefined);
  doubles.acceptInvite.mockResolvedValue(undefined);
  doubles.declineInvite.mockResolvedValue(undefined);
  doubles.revokeInvite.mockResolvedValue(undefined);
  doubles.listGrants.mockResolvedValue([]);
  doubles.revokeGrant.mockResolvedValue(undefined);
  doubles.createSpace.mockResolvedValue({ id: "s-new", path: "/mnt/s-new", type: "firestore" });
  doubles.navigateSpaces.mockResolvedValue(undefined);
  doubles.connectSource.mockResolvedValue(answer());
  doubles.convertSpaceToShared.mockResolvedValue(undefined);
  doubles.leaveSpace.mockResolvedValue(undefined);
  doubles.deleteSpace.mockResolvedValue(undefined);
  doubles.restoreSpace.mockResolvedValue(undefined);
  doubles.renameSpace.mockResolvedValue(undefined);
}

/** A refusal as the SDK's own verbs reject with it: an Error carrying `code`. */
export const refusal = (code: string) => Object.assign(new Error(code), { code });

/** A request the test answers when it is ready. */
export function pending<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

/** The module the `vi.mock` factory returns for `@immediately-run/sdk`. */
export const sdkModule = {
  listAllSpaces: () => doubles.listAllSpaces(),
  getSpaceMembers: (id: string) => doubles.getSpaceMembers(id),
  listPendingInvites: (id: string) => doubles.listPendingInvites(id),
  inviteToSpace: (id: string, h: string, r: string) => doubles.inviteToSpace(id, h, r),
  acceptInvite: (id: string) => doubles.acceptInvite(id),
  declineInvite: (id: string) => doubles.declineInvite(id),
  revokeInvite: (id: string, uid: string) => doubles.revokeInvite(id, uid),
  unshareSpace: (id: string, uid: string) => doubles.unshareSpace(id, uid),
  setSpaceRole: (id: string, uid: string, r: string) => doubles.setSpaceRole(id, uid, r),
  listGrants: () => doubles.listGrants(),
  revokeGrant: (k: string, id: string) => doubles.revokeGrant(k, id),
  createSpace: (opts?: unknown) => doubles.createSpace(opts),
  navigateSpaces: (t: SpacesTarget) => doubles.navigateSpaces(t),
  // The SDK's own function, over the host below, so its naming and its reading of a refusal are tested.
  invoke,
  convertSpaceToShared: (id: string) => doubles.convertSpaceToShared(id),
  leaveSpace: (id: string) => doubles.leaveSpace(id),
  deleteSpace: (id: string) => doubles.deleteSpace(id),
  restoreSpace: (id: string) => doubles.restoreSpace(id),
  renameSpace: (id: string, name: string) => doubles.renameSpace(id, name),
  useInvites: () => useLive(() => live.invites),
  useSpacesMode: () => useLive(() => live.mode),
  useRegion: () => live.region,
  useAuth: () => ({ status: live.auth }),
};

const host = createMockHost();
host.stubProtocol("spaces", "connectSource", (params) => doubles.connectSource(params));
host.install();
