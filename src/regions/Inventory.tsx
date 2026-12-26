// The Spaces activity's panel: the reader's spaces as a listbox. Selecting one asks the
// host to move the mode there; which row is selected comes from the host's pushed route,
// never from this frame's state, so the panel and the main pane always agree.
//
// Invitations are events and live in notifications: this panel points at them with one
// line and never lists them. Creating a space is the main pane's door; this panel learns
// of the new space when the host's route selects it and the list does not have it.
import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { navigateSpaces, useInvites, useSpacesMode } from "@immediately-run/sdk";
import { COPY } from "../data/copy";
import { useReaderUid } from "../hooks/useAnchorship";
import { useFocusFallback } from "../hooks/useFocusFallback";
import { useSpaceLifecycle } from "../hooks/useSpaceLifecycle";
import { useSpaceList } from "../hooks/useSpaceList";
import { activeOption, inventoryRow, inviteLine, kindOf, nextActiveIndex, shouldRelist, type InventorySpace } from "../lib/inventory";
import { lifecycleActions, removalsOf, shownLine, withRemovals, type Removal } from "../lib/lifecycle";
import LiveRegion from "../components/LiveRegion";
import SpaceRow from "../components/SpaceRow";
import SpaceRowMenu from "../components/SpaceRowMenu";
import "./Inventory.css";

const SKELETON_ROWS = 4;

export default function Inventory() {
  const list = useSpaceList();
  const invites = useInvites();
  const route = useSpacesMode()?.route;
  const selectedId = route?.spaceId ?? null;
  const baseId = useId();
  const [active, setActive] = useState<number | null>(null);
  // The active option is marked only while the listbox has focus; otherwise hover alone
  // shows a row's Open pill.
  const [focused, setFocused] = useState(false);
  const [hovered, setHovered] = useState<string | null>(null);
  const { state, reload, navigate, announce, retract } = list;
  const lifecycle = useSpaceLifecycle<InventorySpace>(
    (_, line) => list.announce(line),
    (_, space, present) => list.settle(space, present),
  );
  const listbox = useRef<HTMLUListElement>(null);
  const section = useRef<HTMLElement>(null);
  // A row that goes away takes the focused button with it.
  const keepFocus = useFocusFallback(() => listbox.current ?? section.current);
  // Any shared space the reader owns will do: they may be its creator, or not.
  const uid = useReaderUid(state.status === "ready"
    ? state.spaces.find((space) => space.role === "owner" && kindOf(space) === "shared")?.spaceId
    : undefined);

  // The last reading made for a space that the route named and the list did not have.
  const relist = useRef<{ spaceId: string | null }>({ spaceId: null });
  useEffect(() => {
    if (!shouldRelist(state, selectedId, relist.current.spaceId)) return;
    const mine = (relist.current = { spaceId: selectedId });
    const run = async () => {
      const answer = await reload();
      if (answer?.status === "ready") return retract(COPY.listFailed);
      // Not read, so selecting the space again asks again. A failure changes neither the list
      // nor the route, so it does not start another reading by itself. If the reader has gone
      // elsewhere meanwhile, the note belongs to a newer reading.
      if (relist.current === mine) relist.current = { spaceId: null };
      if (answer?.status === "failed") announce(COPY.listFailed);
    };
    void run();
  }, [state, selectedId, reload, announce, retract]);

  const latestRoute = useRef(route);
  useEffect(() => {
    latestRoute.current = route;
  }, [route]);
  // Counts what the reader asked to open, which the route shows only once the host agrees.
  const opened = useRef(0);
  const go = (spaceId: string) => {
    opened.current++;
    navigate({ spaceId, activity: "spaces" }, COPY.openFailed);
  };

  if (state.status === "auth-required") return null;
  if (state.status === "refused") return <p className="inv-refused">{COPY.listRefused}</p>;

  const remove = async (action: Removal, space: InventorySpace) => {
    const { spaceId } = space;
    const wasSelected = spaceId === selectedId;
    const openedBefore = opened.current;
    // The host takes the whole mode down when the selected space goes, and Undo with it, so
    // the selection is given up before the host is asked.
    if (wasSelected) {
      navigateSpaces({ spaceId: null, activity: "spaces" }).catch((e: unknown) => {
        console.error("space-manager: navigateSpaces refused", e);
      });
    }
    const outcome = await lifecycle.remove(action, spaceId, space);
    if (outcome !== "refused" || !wasSelected || opened.current !== openedBefore) return;
    // The space is still there, so it opens again, unless the reader has gone elsewhere. The
    // route may not have given it up yet.
    const now = latestRoute.current;
    if (now?.activity === "spaces" && (now.spaceId === null || now.spaceId === spaceId)) go(spaceId);
  };

  const entryOf = (space: InventorySpace) => lifecycle.entries[space.spaceId];
  const isDeleted = (space: InventorySpace) => ["deleted", "restoring"].includes(entryOf(space)?.status ?? "");
  const rows = state.status === "ready" ? withRemovals(state.spaces, lifecycle.entries) : [];
  const spaces = rows.filter((space) => !isDeleted(space));
  const inRow = rows.some((space) => shownLine(entryOf(space)) === list.announcement.message);
  // Each row has two lines of the grid: the option with its menu, and what the menu opens.
  const line = (space: InventorySpace) => ({ "--row": 2 * rows.indexOf(space) + 1 }) as CSSProperties;
  const activeIndex = activeOption(spaces.length, spaces.findIndex((s) => s.spaceId === selectedId), active);
  const optionId = (i: number) => `${baseId}-opt-${i}`;
  const pointer = inviteLine(invites.length);

  const onKeyDown = (e: KeyboardEvent<HTMLUListElement>) => {
    if (e.key === "Enter") {
      const space = spaces[activeIndex];
      if (space && entryOf(space)?.status !== "pending") {
        e.preventDefault();
        go(space.spaceId);
      }
      return;
    }
    const next = nextActiveIndex(e.key, activeIndex, spaces.length);
    if (next === null) return;
    e.preventDefault();
    setActive(next);
  };

  return (
    <section className="inv" aria-labelledby={`${baseId}-h`} ref={section} tabIndex={-1} {...keepFocus}>
      <header className="inv-hd">
        <span className="tag">{COPY.eyebrow}</span>
        <h2 className="inv-h" id={`${baseId}-h`}>
          {COPY.heading}
        </h2>
      </header>

      {state.status === "loading" && (
        <ul className="inv-skeleton" aria-busy="true" aria-label={COPY.loading}>
          {Array.from({ length: SKELETON_ROWS }, (_, i) => (
            <li key={i} className="inv-skeleton-row" />
          ))}
        </ul>
      )}

      {state.status === "failed" && <p className="inv-msg">{COPY.listFailed}</p>}

      {state.status === "ready" && rows.length === 0 && <p className="inv-msg">{COPY.empty}</p>}

      {rows.length > 0 && (
        <div className="inv-rows" onPointerLeave={() => setHovered(null)}>
          {spaces.length > 0 && (
            <ul
              className="inv-list"
              role="listbox"
              ref={listbox}
              tabIndex={0}
              style={{ gridRow: `1 / span ${2 * rows.length}` }}
              aria-labelledby={`${baseId}-h`}
              aria-activedescendant={optionId(activeIndex)}
              onKeyDown={onKeyDown}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
            >
              {spaces.map((space, i) => (
                <SpaceRow
                  key={space.spaceId}
                  optionId={optionId(i)}
                  row={inventoryRow(space)}
                  selected={space.spaceId === selectedId}
                  active={focused && i === activeIndex}
                  pending={entryOf(space)?.status === "pending"}
                  style={line(space)}
                  onOpen={() => {
                    setActive(i);
                    go(space.spaceId);
                  }}
                  onHover={() => setHovered(space.spaceId)}
                />
              ))}
            </ul>
          )}
          {rows.map((space) => (
            <SpaceRowMenu
              key={space.spaceId}
              space={space}
              removals={removalsOf(lifecycleActions(space, uid))}
              lifecycle={entryOf(space)}
              shown={space.spaceId === hovered || (focused && space === spaces[activeIndex])}
              style={line(space)}
              active={space === spaces[activeIndex]}
              onRemove={(action) => void remove(action, space)}
              onUndo={() => void lifecycle.undo(space.spaceId, space)}
            />
          ))}
        </div>
      )}

      {pointer && (
        <button type="button" className="inv-invites" onClick={() => navigate({ destination: "notifications" }, COPY.openNotificationsFailed)}>
          {pointer}
        </button>
      )}

      <div className={inRow ? "inv-status is-in-row" : "inv-status"}><LiveRegion {...list.announcement} /></div>
    </section>
  );
}
