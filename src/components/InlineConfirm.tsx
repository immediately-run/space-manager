import { useEffect, useRef } from "react";
import { COPY } from "../data/copy";

export default function InlineConfirm({ question, confirmLabel, onConfirm, onCancel }: {
  question: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const cancel = useRef<HTMLButtonElement>(null);
  useEffect(() => { cancel.current?.focus(); }, []);
  return (
    <div className="inline-confirm" role="group" aria-label={question} onKeyDown={(e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onCancel();
      }
    }}>
      <p>{question}</p>
      <button type="button" className="btn-ghost" onClick={onConfirm}>{confirmLabel}</button>
      <button type="button" className="btn-ghost" ref={cancel} onClick={onCancel}>{COPY.cancel}</button>
    </div>
  );
}
