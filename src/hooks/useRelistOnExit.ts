// Lists the spaces again when the route gives up its space, because the reader may have left
// or deleted it in the panel. The panel gives the space up before it asks the host to take it
// away, so a list read at once may still have it: while it does, it is read again a few times.
// A reader who only closed the space costs those reads and sees no change.
//
// Removing a space that was not open changes no route, so it is not noticed here (R3-1391).
import { useEffect, useRef } from "react";
import type { SpaceList } from "./useSpaceList";

/** When the list is read, in milliseconds after the route gave up its space. */
export const RELIST_AT_MS = [0, 1000, 4000, 12000];

export function useRelistOnExit(spaceId: string | null, { state, reload }: Pick<SpaceList, "state" | "reload">): void {
  const latest = useRef(state);
  useEffect(() => {
    latest.current = state;
  }, [state]);

  const last = useRef(spaceId);
  useEffect(() => {
    const closed = last.current;
    last.current = spaceId;
    if (closed === null || spaceId !== null) return;
    const isGone = () => latest.current.status === "ready" && !latest.current.spaces.some((space) => space.spaceId === closed);
    const timers = RELIST_AT_MS.map((at, i) => setTimeout(() => {
      if (i === 0 || !isGone()) void reload();
    }, at));
    return () => timers.forEach((timer) => clearTimeout(timer));
  }, [spaceId, reload]);
}
