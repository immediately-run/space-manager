// What a reader can do to one space of the inventory. It sits beside the listbox, not in it:
// an option cannot hold a button. It renders the two cells of its row in the inventory's
// grid: the menu button, which turns into the busy label, and below the space's own line the
// confirmation, a failure, or the deleted space's Undo.
import { useCallback, useRef, useState, type CSSProperties } from "react";
import { COPY } from "../data/copy";
import { useFocusFallback } from "../hooks/useFocusFallback";
import type { InventorySpace } from "../lib/inventory";
import type { Lifecycle, Removal } from "../lib/lifecycle";
import { spaceName } from "../lib/display";
import DeletedSpace from "./DeletedSpace";
import InlineConfirm from "./InlineConfirm";
import RowMenu from "./RowMenu";

export default function SpaceRowMenu({ space, removals, lifecycle, shown, active, style, onRemove, onUndo }: {
  space: InventorySpace;
  removals: readonly Removal[];
  lifecycle: Lifecycle<InventorySpace> | undefined;
  /** The row is hovered or active; otherwise the button shows only with focus. */
  shown: boolean;
  /** The list's active row. Only its button is a tab stop, so Tab goes from a row to its menu. */
  active: boolean;
  /** Places the cells on the row's lines. */
  style: CSSProperties;
  onRemove: (action: Removal) => void;
  onUndo: () => void;
}) {
  const [confirming, setConfirming] = useState<Removal | null>(null);
  const cells = useRef<HTMLDivElement>(null);
  // A closed question gives focus back to the menu button; the button that wrote is replaced
  // by its busy label, and that by the menu button or Undo.
  const keepFocus = useFocusFallback(() => cells.current?.querySelector("button"));
  const name = spaceName(space.name);
  // Set on the element: `RowMenu` is changed in another pull request (R3-716), and so has no
  // `tabIndex` of its own yet.
  const tabStop = useCallback((button: HTMLButtonElement | null) => {
    if (button) button.tabIndex = active ? 0 : -1;
  }, [active]);
  if (lifecycle?.status === "deleted" || lifecycle?.status === "restoring") {
    return (
      <div className="inv-cells" ref={cells} style={style} {...keepFocus}>
        <div className="inv-detail"><DeletedSpace name={name} entry={lifecycle} onUndo={onUndo} /></div>
      </div>
    );
  }

  return (
    <div className="inv-cells" ref={cells} style={style} {...keepFocus}>
      <div className={shown || confirming || lifecycle ? "inv-actions is-shown" : "inv-actions"}>
        {lifecycle?.status === "pending"
          ? <button type="button" className="btn-ghost" aria-disabled="true">{COPY.removal[lifecycle.action].busy}</button>
          : removals.length > 0 && (
            <RowMenu label={COPY.spaceActions(name)} buttonRef={tabStop} items={removals.map((action) => (
              { id: action, label: COPY.removal[action].label, onSelect: () => setConfirming(action) }
            ))} />
          )}
      </div>
      {confirming && (
        <div className="inv-detail">
          <InlineConfirm question={COPY.removal[confirming].question} confirmLabel={COPY.removal[confirming].label}
            onConfirm={() => {
              setConfirming(null);
              onRemove(confirming);
            }}
            onCancel={() => setConfirming(null)} />
        </div>
      )}
      {lifecycle?.status === "failed" && !confirming && <p className="inv-detail inv-error">{lifecycle.line}</p>}
    </div>
  );
}
