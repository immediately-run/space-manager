import type { GrantRecord } from "@immediately-run/sdk";
import { COPY } from "../data/copy";
import { SETTINGS_SECTIONS, type SettingsContext } from "../data/settingsSections";
import { decodeApp } from "./display";

type SettingsSection = (typeof SETTINGS_SECTIONS)[number];

export function visibleSections(ctx: SettingsContext): SettingsSection[] {
  return SETTINGS_SECTIONS.filter((section) => section.visible(ctx));
}

export function resolveSection(routeSection: string | undefined, visible: readonly SettingsSection[]) {
  return visible.find(({ id }) => id === routeSection) ?? visible[0];
}

export function grantsForSpace(grants: readonly GrantRecord[], spaceId: string): GrantRecord[] {
  return grants.filter((grant) => grant.spaceId === spaceId);
}

export interface GrantRule {
  subtree: string;
  mode: "ro" | "rw";
}

/** Everything one grant allows. Its `subtree` and `mode` only copy the first rule; a host that
 *  sends no `rules` has just that one. The SDK's type has `rules` from 0.101 on. */
export function grantRules({ rules, subtree = "/", mode }: GrantRecord & { rules?: GrantRule[] }): GrantRule[] {
  return rules?.length ? rules : [{ subtree, mode }];
}

export function grantRuleLabel(appKey: string, { mode }: GrantRule): string {
  return COPY.appMay(decodeApp(appKey), mode === "ro" ? "read" : "change");
}

/** Where one app's revoke in one space stands. `revision` counts the committed revokes. */
export type Revocation =
  | { status: "pending" }
  | { status: "failed"; line: string }
  | { status: "revoked"; revision: number };

/** The host revokes an app's grants for a space together, so that pair is what a revoke is about. */
export const revocationKey = (appKey: string, spaceId: string): string => `${spaceId} ${appKey}`;

export interface GrantRow {
  /** Names the grant, not its place, so a reload keeps the rows it still has. */
  key: string;
  grant: GrantRecord;
  revocation?: Exclude<Revocation, { status: "revoked" }>;
}

/**
 * The rows for a grant list that was loaded at `loadedAt`. A list loaded before a revoke
 * still has the revoked app in it; one loaded after says what the host really holds.
 */
export function grantRows(
  grants: readonly GrantRecord[],
  revocations: Readonly<Record<string, Revocation | undefined>>,
  loadedAt: number,
): GrantRow[] {
  const seen = new Map<string, number>();
  return grants.flatMap((grant) => {
    const name = JSON.stringify([grant.appKey, grant.mountId, grant.mode, grant.subtree]);
    const nth = seen.get(name) ?? 0;
    seen.set(name, nth + 1);
    const key = `${name}#${nth}`;
    const revocation = revocations[revocationKey(grant.appKey, grant.spaceId)];
    if (revocation?.status !== "revoked") return [{ key, grant, revocation }];
    return revocation.revision > loadedAt ? [] : [{ key, grant }];
  });
}

export function revokeFailureLine(code: string | undefined, app: string): string {
  switch (code) {
    case "forbidden": return `${COPY.appRevokeFailed(app)} ${COPY.forbidden}`;
    case "auth-required": return `${COPY.appRevokeFailed(app)} ${COPY.signedOut}`;
    default: return COPY.appRevokeFailed(app);
  }
}
