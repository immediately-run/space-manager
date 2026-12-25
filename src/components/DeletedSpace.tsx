// What stands where a deleted space was, for as long as the deletion can be undone.
import { COPY } from "../data/copy";

export default function DeletedSpace({ name, entry, onUndo }: {
  name: string;
  entry: { status: "deleted" | "restoring"; line?: string };
  onUndo: () => void;
}) {
  const busy = entry.status === "restoring";
  return (
    <div className="deleted-space">
      <p>{COPY.deleted(name)}</p>
      <button type="button" className="btn-ghost" aria-disabled={busy} onClick={() => { if (!busy) onUndo(); }}>
        {busy ? COPY.restoring : COPY.undo}
      </button>
      {entry.line && <p className="deleted-error">{entry.line}</p>}
    </div>
  );
}
