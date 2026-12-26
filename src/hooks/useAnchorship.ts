// Who the reader is and who created a space: together they tell the anchor owner, who cannot
// leave, from any other owner. Both stay undefined until the host answers, and if it cannot.
import { useEffect, useState } from "react";
import { getSpaceMembers, listAllSpaces, type Member } from "@immediately-run/sdk";
import { uidOf } from "../lib/display";

function useAnswer(spaceId: string | undefined, ask: (spaceId: string) => Promise<string | undefined>) {
  const [answer, setAnswer] = useState<{ spaceId: string; uid?: string }>();
  useEffect(() => {
    if (spaceId === undefined) return;
    let current = true;
    ask(spaceId).then(
      (uid) => { if (current) setAnswer({ spaceId, uid }); },
      (e: unknown) => console.error("space-manager: could not tell whose space this is", e),
    );
    return () => { current = false; };
  }, [spaceId, ask]);
  return answer?.spaceId === spaceId ? answer?.uid : undefined;
}

// The host marks the caller's own row. The pinned SDK's `Member` does not declare the field yet.
const askReader = async (spaceId: string) => {
  const members: (Member & { self?: boolean })[] = await getSpaceMembers(spaceId);
  const own = members.find((member) => member.self);
  return own && uidOf(own.grantee);
};
const askAnchor = async (spaceId: string) =>
  (await listAllSpaces()).find((space) => space.spaceId === spaceId)?.owner;

/** The reader's uid, read from any one space they are in. */
export const useReaderUid = (spaceId: string | undefined) => useAnswer(spaceId, askReader);
/** The uid of the space's creator, for a surface whose own space record does not carry it. */
export const useAnchorUid = (spaceId: string | undefined) => useAnswer(spaceId, askAnchor);
