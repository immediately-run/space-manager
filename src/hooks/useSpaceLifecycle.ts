// Leaving, deleting and undoing, for whichever surface started it. The surface renders the
// entry in place of its controls; `onSettled` tells it when the space is really gone or back.
import { useEffect, useRef, useState } from "react";
import { deleteSpace, leaveSpace, restoreSpace } from "@immediately-run/sdk";
import { COPY, UNDO_WINDOW_MS } from "../data/copy";
import { codeOf, spaceName } from "../lib/display";
import { lifecycleFailure, removalOutcome, type Lifecycle, type Lifecycles, type Removal, type RemovalOutcome } from "../lib/lifecycle";

export interface SpaceLifecycle<T> {
  entries: Lifecycles<T>;
  remove: (action: Removal, id: string, space: T) => Promise<RemovalOutcome>;
  undo: (id: string, space: T) => Promise<void>;
}

const VERBS = { leave: leaveSpace, delete: deleteSpace };

export function useSpaceLifecycle<T extends { name?: string }>(
  announce: (id: string, line: string) => void,
  onSettled?: (id: string, space: T, present: boolean) => void,
): SpaceLifecycle<T> {
  const [entries, setEntries] = useState<Lifecycles<T>>({});
  const windows = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const open = windows.current;
    return () => open.forEach((timer) => clearTimeout(timer));
  }, []);

  const set = (id: string, entry?: Lifecycle<T>) => setEntries((prev) => ({ ...prev, [id]: entry }));
  const nameOf = (space: T) => spaceName(space.name || undefined);

  const openUndo = (id: string, space: T, line?: string) => {
    set(id, { status: "deleted", space, line });
    windows.current.set(id, setTimeout(() => {
      set(id, { status: "gone", line: COPY.deleted(nameOf(space)) });
      onSettled?.(id, space, false);
    }, UNDO_WINDOW_MS));
  };

  const remove = async (action: Removal, id: string, space: T): Promise<RemovalOutcome> => {
    set(id, { status: "pending", action, space });
    try {
      await VERBS[action](id);
    } catch (e) {
      const code = codeOf(e);
      const line = lifecycleFailure(action, code);
      set(id, line === null ? undefined : { status: "failed", line });
      if (line !== null) announce(id, line);
      return removalOutcome(code);
    }
    if (action === "delete") {
      openUndo(id, space);
      announce(id, COPY.deleted(nameOf(space)));
    } else {
      const line = COPY.left(nameOf(space));
      set(id, { status: "gone", line });
      onSettled?.(id, space, false);
      announce(id, line);
    }
    return "done";
  };

  const undo = async (id: string, space: T) => {
    clearTimeout(windows.current.get(id));
    set(id, { status: "restoring", space });
    try {
      await restoreSpace(id);
      set(id, undefined);
      onSettled?.(id, space, true);
      announce(id, COPY.restored(nameOf(space)));
    } catch (e) {
      // The space is still deleted, so the reader gets a whole window to try again.
      const line = lifecycleFailure("restore", codeOf(e)) ?? undefined;
      openUndo(id, space, line);
      if (line) announce(id, line);
    }
  };

  return { entries, remove, undo };
}
