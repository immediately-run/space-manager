// The Settings activity's requests to the host, kept above the section switch and per space,
// so leaving a section never forgets a request that is still running.
import { useEffect, useRef, useState } from "react";
import { convertSpaceToShared, navigateSpaces, renameSpace, revokeGrant, type SpacesModeSpace } from "@immediately-run/sdk";
import { COPY } from "../data/copy";
import { codeOf, decodeApp } from "../lib/display";
import { lifecycleFailure, type Removal } from "../lib/lifecycle";
import { revocationKey, revokeFailureLine, type Revocation } from "../lib/settings";
import { useSpaceLifecycle, type SpaceLifecycle } from "./useSpaceLifecycle";

export type Conversion = { status: "converting" | "shared" } | { status: "failed"; line: string };

export type Rename = { status: "renaming" } | { status: "failed"; line: string };

export interface SettingsWork {
  /** The shown space's name, with a rename the host has committed but not pushed yet. */
  name: string;
  renames: Readonly<Record<string, Rename | undefined>>;
  /** Renames the shown space; resolves to whether the host did it. */
  rename: (name: string) => Promise<boolean>;
  lifecycle: SpaceLifecycle<SpacesModeSpace>;
  /** Leaves or deletes; a space the reader left is not shown any longer. */
  remove: (action: Removal, space: SpacesModeSpace) => Promise<void>;
  conversions: Readonly<Record<string, Conversion | undefined>>;
  convert: (spaceId: string) => Promise<void>;
  /** Forget a failed conversion, once the reader tries again. */
  clearConversion: (spaceId: string) => void;
  revocations: Readonly<Record<string, Revocation | undefined>>;
  /** Counts the revokes the host has committed: a grant list loaded before one is out of date. */
  revision: number;
  revoke: (appKey: string, spaceId: string) => Promise<void>;
}

/** `space` is the shown one as the host pushed it. */
export function useSettingsWork(space: SpacesModeSpace | null | undefined, announce: (line: string) => void): SettingsWork {
  const shownSpace = space?.id;
  const [conversions, setConversions] = useState<SettingsWork["conversions"]>({});
  const [revokes, setRevokes] = useState<Pick<SettingsWork, "revocations" | "revision">>({ revocations: {}, revision: 0 });
  const [renames, setRenames] = useState<SettingsWork["renames"]>({});
  // A committed name stands in for the one it replaced, `over`, until the host pushes another.
  const [names, setNames] = useState<Readonly<Record<string, { over: string; name: string } | undefined>>>({});
  const shown = useRef(shownSpace);
  useEffect(() => { shown.current = shownSpace; }, [shownSpace]);

  // A line about a space the reader has left would sound like news about this one.
  const say = (spaceId: string, line: string) => { if (shown.current === spaceId) announce(line); };
  const lifecycle = useSpaceLifecycle<SpacesModeSpace>(say);
  const setConversion = (spaceId: string, conversion: Conversion | undefined) =>
    setConversions((prev) => ({ ...prev, [spaceId]: conversion }));

  const convert = async (spaceId: string) => {
    setConversion(spaceId, { status: "converting" });
    say(spaceId, COPY.converting);
    try {
      await convertSpaceToShared(spaceId);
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

  const renamed = space ? names[space.id] : undefined;
  const standsIn = renamed !== undefined && renamed.over === space?.name;
  // Forgotten at once, or it would stand in again if the space ever got its old name back.
  if (space && renamed && !standsIn) setNames((prev) => ({ ...prev, [space.id]: undefined }));
  const name = standsIn ? renamed.name : space?.name ?? "";

  const rename = async (name: string) => {
    if (!space) return false;
    const { id } = space;
    const sent = name.trim();
    setRenames((prev) => ({ ...prev, [id]: { status: "renaming" } }));
    say(id, COPY.renaming);
    try {
      await renameSpace(id, sent);
    } catch (e) {
      const line = lifecycleFailure("rename", codeOf(e));
      setRenames((prev) => ({ ...prev, [id]: line === null ? undefined : { status: "failed", line } }));
      if (line !== null) say(id, line);
      return false;
    }
    setRenames((prev) => ({ ...prev, [id]: undefined }));
    setNames((prev) => ({ ...prev, [id]: { over: space.name, name: sent } }));
    say(id, COPY.renamed(sent));
    return true;
  };

  const remove = async (action: Removal, removed: SpacesModeSpace) => {
    const outcome = await lifecycle.remove(action, removed.id, removed);
    if (outcome !== "done" || action !== "leave" || shown.current !== removed.id) return;
    navigateSpaces({ spaceId: null, activity: "spaces" }).catch((e: unknown) => {
      console.error("space-manager: navigateSpaces refused", e);
    });
  };

  return { name, renames, rename, lifecycle, remove, conversions, convert, clearConversion: (id) => setConversion(id, undefined), ...revokes, revoke };
}
