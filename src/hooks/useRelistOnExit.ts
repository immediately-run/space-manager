// Lists the spaces again when the route gives up its space, because the reader may have left
// or deleted it in the panel. The panel gives the space up before it asks the host to take it
// away, so a list read at once may still have it: while it does, it is read again a few times.
// The last reading is for Undo, which brings the space back without a word to this frame.
// A reader who only closed the space costs those reads and sees no change.
//
// Removing a space that was not open changes no route, so it is not noticed here (R3-1391).
import { useEffect, useRef } from "react";
import { UNDO_WINDOW_MS } from "../data/copy";
import type { SpaceList } from "./useSpaceList";

/** When the list is read until the space is off it, in milliseconds after the route gave it up. */
export const RELIST_AT_MS = [0, 1000, 4000, 12000];
/** When it is read once more. The panel's undo window opens a little after the route moved, and
 *  an Undo at its very end needs the host's answer too. */
export const LAST_RELIST_AT_MS = UNDO_WINDOW_MS + 5000;

export function useRelistOnExit(spaceId: string | null, reload: SpaceList["reload"]): void {
  const last = useRef(spaceId);
  useEffect(() => {
    const closed = last.current;
    last.current = spaceId;
    if (closed === null || spaceId !== null) return;
    // Taken from what the host answers, not from the list on screen: that one outlives a failed
    // reading, and may never have had the space.
    let gone = false;
    const read = async () => {
      const answer = await reload();
      if (answer?.status === "ready") gone = !answer.spaces.some((space) => space.spaceId === closed);
    };
    const timers = RELIST_AT_MS.map((at) => setTimeout(() => {
      if (!gone) void read();
    }, at));
    timers.push(setTimeout(() => void read(), LAST_RELIST_AT_MS));
    return () => timers.forEach((timer) => clearTimeout(timer));
  }, [spaceId, reload]);
}
