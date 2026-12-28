// Display helpers shared by every region of this app. Owner-written fields (names,
// logins) are untrusted: React escapes text children, so a name is safe as `{...}`.
import type { Member } from "@immediately-run/sdk";
import { COPY } from "../data/copy";

/** `user:<uid>` → `<uid>`. */
export const uidOf = (principal: string): string => principal.replace(/^user:/, "");

export const codeOf = (e: unknown): string | undefined => {
  const code = (e as { code?: unknown } | null)?.code;
  return typeof code === "string" ? code : undefined;
};

/** appKey = enc(provider)__enc(namespace)__enc(repository), then __enc(program) for a program
 *  other than the repository's default → `namespace/repository`, or `namespace/repository · program`. */
export const decodeApp = (appKey: string): string => {
  try {
    const [, ns, repo, program] = appKey.split("__").map(decodeURIComponent);
    if (!ns || !repo) return appKey;
    return program ? `${ns}/${repo} · ${program}` : `${ns}/${repo}`;
  } catch {
    // A malformed percent-escape: show the raw key rather than nothing.
    return appKey;
  }
};

/** A member's handle, or a short id when the host resolved no login. */
export const labelOf = (m: Member): string =>
  m.login ? `@${m.login}` : `#${uidOf(m.grantee).split(":").slice(1).join(":") || uidOf(m.grantee)}`;

/** The first letter of a name, as a mark in place of a picture. A character is not cut in half. */
export const initialOf = (name: string): string => [...name.trim()][0]?.toUpperCase() ?? "";

/** A space's name as shown, with the host's own fallback for an unnamed space. */
export const spaceName = (name: string | undefined): string => name ?? COPY.untitled;
