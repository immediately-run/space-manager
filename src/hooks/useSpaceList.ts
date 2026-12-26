// The reader's spaces as one region sees them: the load state, the create in flight, and
// the line the region's live region announces. Each frame holds its own copy; spaces are
// not pushed by the host, so a frame learns of a change by its own write or a reload
// (the inventory reloads when the host's route names a space it does not list, the main pane
// when the route gives its space up).
import { useCallback, useEffect, useRef, useState } from "react";
import { createSpace, listAllSpaces, navigateSpaces, type SpacesTarget } from "@immediately-run/sdk";
import { COPY } from "../data/copy";
import { useAnnounce } from "../lib/announce";
import {
  createFailureLine,
  listStateFromError,
  settledSpace,
  type InventorySpace,
  type ListState,
  type SpaceKind,
} from "../lib/inventory";

export interface SpaceList {
  state: ListState;
  /** The kind of the create in flight, or null when none is. */
  pendingKind: SpaceKind | null;
  /** The last settle, for the region's `role="status"`. */
  announcement: { message: string; sequence: number };
  announce: (message: string) => void;
  /** Clears the announcement if it still is this one. */
  retract: (message: string) => void;
  /** Resolves to what the host answered, or to null when a newer request took this one's place. */
  reload: () => Promise<ListState | null>;
  /** Creates a space; resolves to the new space's id, or null when none settled. */
  create: (kind: SpaceKind) => Promise<string | null>;
  /** Asks the host to move; a refusal is logged and `failLine` is announced. */
  navigate: (target: SpacesTarget, failLine: string) => void;
  /** Adds or drops one space, from the answer to a write this frame made. */
  settle: (space: InventorySpace, present: boolean) => void;
}

export function useSpaceList(): SpaceList {
  const [state, setState] = useState<ListState>({ status: "loading" });
  const [pendingKind, setPendingKind] = useState<SpaceKind | null>(null);
  const { announcement, announce, retract } = useAnnounce();
  // Only the newest list request may land: an older one answering late (the first load,
  // started before a create) would otherwise overwrite a list that has the new space.
  const latestLoad = useRef(0);
  const loading = useRef(false);
  const current = useRef(state);
  useEffect(() => {
    current.current = state;
  }, [state]);

  const reload = useCallback(async () => {
    const seq = ++latestLoad.current;
    loading.current = true;
    let next: ListState;
    try {
      next = { status: "ready", spaces: await listAllSpaces() };
    } catch (e) {
      next = listStateFromError(e);
      // auth-required renders nothing and failed renders a generic line; both are
      // logged so the cause is not lost.
      if (next.status !== "refused") console.error("space-manager: listAllSpaces failed", e);
    }
    if (seq !== latestLoad.current) return null;
    loading.current = false;
    // An older list is still the best one there is when a later reading fails.
    setState((s) => (next.status === "failed" && s.status === "ready" ? s : next));
    return next;
  }, []);

  useEffect(() => {
    const run = async () => {
      await reload();
    };
    void run();
  }, [reload]);

  const settle = useCallback((space: InventorySpace, present: boolean) => {
    setState((s) => {
      if (s.status !== "ready") return s;
      const others = s.spaces.filter((other) => other.spaceId !== space.spaceId);
      return { status: "ready", spaces: present ? [...others, space] : others };
    });
    // A list already on its way may have been read before the write.
    if (loading.current) void reload();
  }, [reload]);

  const create = async (kind: SpaceKind): Promise<string | null> => {
    setPendingKind(kind);
    // The wait is announced at dispatch, then replaced by the settle.
    announce(COPY.creating);
    try {
      // The host takes `kind` on the wire; the pinned SDK types only `name`, so the
      // options are widened here. The host validates the literal either way.
      const mount = await createSpace({ kind } as unknown as Parameters<typeof createSpace>[0]);
      const space = settledSpace(mount, kind);
      if (space && current.current.status === "ready") {
        // The create's own answer is the new row; no list round-trip.
        settle(space, true);
      } else {
        // No id to build the row from, or no settled list to add it to: ask again.
        await reload();
      }
      announce(COPY.created);
      return mount.id ?? null;
    } catch (e) {
      // A cancel is the reader dismissing the host's consent: the wait line clears and
      // nothing else is said.
      const line = createFailureLine(e);
      if (line !== null) console.error("space-manager: createSpace failed", e);
      announce(line ?? "");
      return null;
    } finally {
      setPendingKind(null);
    }
  };

  const navigate = (target: SpacesTarget, failLine: string) => {
    navigateSpaces(target).catch((e: unknown) => {
      console.error("space-manager: navigateSpaces refused", e);
      announce(failLine);
    });
  };

  return { state, pendingKind, announcement, announce, retract, reload, create, navigate, settle };
}
