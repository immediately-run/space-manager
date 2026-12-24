// The Settings activity's requests to the host, kept above the section switch and per space,
// so leaving a section never forgets a conversion or a revoke that is still running.
import { useEffect, useRef, useState } from "react";
import { revokeGrant } from "@immediately-run/sdk";
import { protocolRequest } from "@immediately-run/sdk/sandboxUtils";
import { COPY } from "../data/copy";
import { codeOf, decodeApp } from "../lib/display";
import { revocationKey, revokeFailureLine, type Revocation } from "../lib/settings";

export type Conversion = { status: "converting" | "shared" } | { status: "failed"; line: string };

export interface SettingsWork {
  conversions: Readonly<Record<string, Conversion | undefined>>;
  convert: (spaceId: string) => Promise<void>;
  /** Forget a failed conversion, once the reader tries again. */
  clearConversion: (spaceId: string) => void;
  revocations: Readonly<Record<string, Revocation | undefined>>;
  /** Counts the revokes the host has committed: a grant list loaded before one is out of date. */
  revision: number;
  revoke: (appKey: string, spaceId: string) => Promise<void>;
}

export function useSettingsWork(shownSpace: string | undefined, announce: (line: string) => void): SettingsWork {
  const [conversions, setConversions] = useState<SettingsWork["conversions"]>({});
  const [revokes, setRevokes] = useState<Pick<SettingsWork, "revocations" | "revision">>({ revocations: {}, revision: 0 });
  const shown = useRef(shownSpace);
  useEffect(() => { shown.current = shownSpace; }, [shownSpace]);

  // A line about a space the reader has left would sound like news about this one.
  const say = (spaceId: string, line: string) => { if (shown.current === spaceId) announce(line); };
  const setConversion = (spaceId: string, conversion: Conversion | undefined) =>
    setConversions((prev) => ({ ...prev, [spaceId]: conversion }));

  const convert = async (spaceId: string) => {
    setConversion(spaceId, { status: "converting" });
    say(spaceId, COPY.converting);
    try {
      // Compatibility path until the SDK pin and R3-1447's host confirmation land.
      await protocolRequest("protocol-spaces", "convertToShared", [{ spaceId, confirm: true }]);
      setConversion(spaceId, { status: "shared" });
      say(spaceId, COPY.converted);
    } catch (e) {
      const code = codeOf(e);
      if (code === "cancelled") {
        setConversion(spaceId, undefined);
        return;
      }
      const line = code === "forbidden" ? COPY.convertForbidden : COPY.convertFailed;
      setConversion(spaceId, { status: "failed", line });
      say(spaceId, line);
    }
  };

  const revoke = async (appKey: string, spaceId: string) => {
    const key = revocationKey(appKey, spaceId);
    const app = decodeApp(appKey);
    setRevokes((prev) => ({ ...prev, revocations: { ...prev.revocations, [key]: { status: "pending" } } }));
    try {
      await revokeGrant(appKey, spaceId);
      setRevokes(({ revocations, revision }) => ({
        revision: revision + 1,
        revocations: { ...revocations, [key]: { status: "revoked", revision: revision + 1 } },
      }));
      say(spaceId, COPY.appRevoked(app));
    } catch (e) {
      const line = revokeFailureLine(codeOf(e), app);
      setRevokes((prev) => ({ ...prev, revocations: { ...prev.revocations, [key]: { status: "failed", line } } }));
      say(spaceId, line);
    }
  };

  return { conversions, convert, clearConversion: (id) => setConversion(id, undefined), ...revokes, revoke };
}
