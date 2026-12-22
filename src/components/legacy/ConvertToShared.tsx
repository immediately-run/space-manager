// Legacy full-tab conversion only. Remove with R3-717; People must not use the
// old confirm literal in lieu of R3-1447's host confirmation.
import { useRef, useState } from "react";
import { protocolRequest } from "@immediately-run/sdk/sandboxUtils";
import { COPY } from "../../data/copy";
import { codeOf } from "../../lib/display";
import InlineConfirm from "../InlineConfirm";

export default function ConvertToShared({ spaceId, onConverted }: {
  spaceId: string;
  onConverted: () => void | Promise<void>;
}) {
  const [armed, setArmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const trigger = useRef<HTMLButtonElement>(null);

  const convert = async () => {
    setArmed(false);
    setBusy(true);
    setMessage("");
    try {
      await protocolRequest("protocol-spaces", "convertToShared", [{ spaceId, confirm: true }]);
      setMessage(COPY.converted);
      await onConverted();
    } catch (e) {
      setMessage(codeOf(e) === "forbidden" ? COPY.convertForbidden : COPY.convertFailed);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="sm-convert">
      <button type="button" className="sm-remove" ref={trigger} disabled={busy}
        onClick={() => setArmed(true)}>{busy ? COPY.converting : COPY.convert}</button>
      {armed && <InlineConfirm question={COPY.confirmConversion} confirmLabel={COPY.convert}
        onConfirm={() => void convert()} onCancel={() => { setArmed(false); trigger.current?.focus(); }} />}
      {message && <p className="sm-msg" role="status">{message}</p>}
    </div>
  );
}
