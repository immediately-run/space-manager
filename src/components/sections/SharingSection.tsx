import { useRef, useState } from "react";
import type { SpacesModeSpace } from "@immediately-run/sdk";
import { protocolRequest } from "@immediately-run/sdk/sandboxUtils";
import { useAnnounce } from "../../lib/announce";
import { codeOf, spaceName } from "../../lib/display";
import InlineConfirm from "../InlineConfirm";
import LiveRegion from "../LiveRegion";

const sharedLine = "This space is shared.";

export default function SharingSection({ space }: { space: SpacesModeSpace }) {
  const [phase, setPhase] = useState<"idle" | "confirming" | "converting" | "shared">("idle");
  const { announcement, announce } = useAnnounce();
  const trigger = useRef<HTMLButtonElement>(null);

  const cancel = () => {
    setPhase("idle");
    trigger.current?.focus();
  };

  const convert = async () => {
    setPhase("converting");
    announce("Converting…");
    try {
      // Compatibility path until the SDK pin and R3-1447's host confirmation land.
      await protocolRequest("protocol-spaces", "convertToShared", [{ spaceId: space.id, confirm: true }]);
      setPhase("shared");
      announce(sharedLine);
    } catch (e) {
      if (codeOf(e) === "cancelled") {
        announce("");
        cancel();
        return;
      }
      setPhase("idle");
      announce(codeOf(e) === "forbidden" ? "Only the owner can convert this space." : "Could not convert this space.");
    }
  };

  const shared = space.kind === "shared" || phase === "shared";
  return (
    <section className="space-settings" aria-label="Sharing">
      {shared ? (
        phase !== "shared" && <p>{sharedLine}</p>
      ) : (
        <>
          <p>Private. Only you have access.</p>
          <button type="button" className="btn-ghost" ref={trigger}
            aria-disabled={phase !== "idle"} onClick={() => {
              if (phase === "idle") setPhase("confirming");
            }}>
            {phase === "converting" ? "Converting…" : "Convert to shared…"}
          </button>
          {phase === "confirming" && (
            <InlineConfirm
              question={`Convert “${spaceName(space.name || undefined)}” to shared? This can’t be undone. Even if you remove everyone, apps will keep treating its contents as shared. Apps using this space may restart. To keep a private copy, create a new private space and copy the files you want.`}
              confirmLabel="Convert to shared" onConfirm={() => void convert()} onCancel={cancel}
            />
          )}
        </>
      )}
      <LiveRegion {...announcement} />
    </section>
  );
}
