import { useId, useRef, useState } from "react";
import type { SpacesModeSpace } from "@immediately-run/sdk";
import { COPY } from "../../data/copy";
import type { SettingsWork } from "../../hooks/useSettingsWork";
import { spaceName } from "../../lib/display";
import { renameError } from "../../lib/lifecycle";

export default function GeneralSection({ space, work }: { space: SpacesModeSpace; work: SettingsWork }) {
  // Null until the reader types, so the field follows the space's name until then.
  const [draft, setDraft] = useState<string | null>(null);
  const [invalid, setInvalid] = useState<string | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const id = useId();

  const rename = work.renames[space.id];
  const busy = rename?.status === "renaming";
  const value = draft ?? space.name;
  const error = invalid ?? (rename?.status === "failed" ? rename.line : null);

  const submit = async () => {
    if (busy) return;
    const problem = renameError(value);
    setInvalid(problem);
    if (problem) {
      field.current?.focus();
      return;
    }
    // What the reader types while this is under way is theirs to keep.
    if (await work.rename(value)) setDraft((now) => (now === value ? null : now));
  };

  return (
    <section className="space-settings" aria-label={COPY.general}>
      <h2>{spaceName(space.name || undefined)}</h2>
      <form className="settings-rename" noValidate onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}>
        <label htmlFor={id}>{COPY.nameLabel}</label>
        <input id={id} ref={field} type="text" autoComplete="off" value={value} aria-invalid={error !== null}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(e) => {
            setDraft(e.target.value);
            setInvalid(null);
          }} />
        <button type="submit" className="btn-ghost" aria-disabled={busy}>{busy ? COPY.renaming : COPY.rename}</button>
      </form>
      {error && <p className="settings-error" id={`${id}-error`}>{error}</p>}
    </section>
  );
}
