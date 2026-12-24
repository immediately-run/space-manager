import { useRef, useState } from "react";
import type { SpacesModeSpace } from "@immediately-run/sdk";
import { COPY } from "../../data/copy";
import { useFocusFallback } from "../../hooks/useFocusFallback";
import type { SettingsWork } from "../../hooks/useSettingsWork";
import { spaceName } from "../../lib/display";
import InlineConfirm from "../InlineConfirm";

export default function SharingSection({ space, work }: { space: SpacesModeSpace; work: SettingsWork }) {
  const [confirming, setConfirming] = useState(false);
  const section = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  // Confirming removes its own button, and a finished conversion removes the trigger.
  const keepFocus = useFocusFallback(() => trigger.current ?? section.current);

  const conversion = work.conversions[space.id];
  const busy = conversion?.status === "converting";
  const shared = space.kind === "shared" || conversion?.status === "shared";

  return (
    <section className="space-settings" aria-label={COPY.sharing} ref={section} tabIndex={-1} {...keepFocus}>
      {shared ? <p>{COPY.converted}</p> : (
        <>
          <p>{COPY.privateSpace}</p>
          <button type="button" className="btn-ghost" ref={trigger} aria-disabled={busy || confirming}
            onClick={() => {
              if (busy || confirming) return;
              work.clearConversion(space.id);
              setConfirming(true);
            }}>
            {busy ? COPY.converting : COPY.convert}
          </button>
          {confirming && (
            <InlineConfirm question={COPY.convertQuestion(spaceName(space.name || undefined))} confirmLabel={COPY.convertConfirm}
              onConfirm={() => {
                setConfirming(false);
                void work.convert(space.id);
              }}
              onCancel={() => setConfirming(false)} />
          )}
          {conversion?.status === "failed" && <p className="settings-error">{conversion.line}</p>}
        </>
      )}
    </section>
  );
}
