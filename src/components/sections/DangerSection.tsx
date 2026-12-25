import { useRef, useState } from "react";
import type { SpacesModeSpace } from "@immediately-run/sdk";
import { COPY } from "../../data/copy";
import { useAnchorUid, useReaderUid } from "../../hooks/useAnchorship";
import { useFocusFallback } from "../../hooks/useFocusFallback";
import type { SettingsWork } from "../../hooks/useSettingsWork";
import { spaceName } from "../../lib/display";
import { lifecycleActions, removalsOf, type Removal } from "../../lib/lifecycle";
import DeletedSpace from "../DeletedSpace";
import InlineConfirm from "../InlineConfirm";

export default function DangerSection({ space, work }: { space: SpacesModeSpace; work: SettingsWork }) {
  const [confirming, setConfirming] = useState<Removal | null>(null);
  const section = useRef<HTMLElement>(null);
  const wrote = useRef<Removal>("delete");
  // The button that wrote comes back after a failure or an undo; else Undo, else the section.
  const keepFocus = useFocusFallback(() =>
    section.current?.querySelector<HTMLElement>(`[data-removal="${wrote.current}"]`)
      ?? section.current?.querySelector("button") ?? section.current);
  // Only a shared space has an owner who is not its creator.
  const asked = space.role === "owner" && space.kind === "shared" ? space.id : undefined;
  const uid = useReaderUid(asked);
  const owner = useAnchorUid(asked);

  const entry = work.lifecycle.entries[space.id];
  const pending = entry?.status === "pending" ? entry.action : null;

  return (
    <section className="space-settings" aria-label={COPY.danger} ref={section} tabIndex={-1} {...keepFocus}>
      {entry?.status === "gone" ? <p>{entry.line}</p>
        : entry?.status === "deleted" || entry?.status === "restoring" ? (
          <DeletedSpace name={spaceName(space.name || undefined)} entry={entry}
            onUndo={() => void work.lifecycle.undo(space.id, space)} />
        ) : (
          <>
            {removalsOf(lifecycleActions({ role: space.role, owner }, uid)).map((action) => (
              <div key={action} className="settings-removal">
                <button type="button" className="btn-ghost" data-removal={action}
                  aria-disabled={pending !== null || confirming === action}
                  onClick={() => {
                    if (pending !== null) return;
                    wrote.current = action;
                    setConfirming(action);
                  }}>
                  {pending === action ? COPY.removal[action].busy : COPY.removal[action].trigger}
                </button>
                {confirming === action && (
                  <InlineConfirm question={COPY.removal[action].question} confirmLabel={COPY.removal[action].label}
                    onConfirm={() => {
                      setConfirming(null);
                      void work.remove(action, space);
                    }}
                    onCancel={() => setConfirming(null)} />
                )}
              </div>
            ))}
            {entry?.status === "failed" && !confirming && <p className="settings-error">{entry.line}</p>}
          </>
        )}
    </section>
  );
}
