import type { GrantRecord } from "@immediately-run/sdk";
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

export function grantRowLabel(grant: GrantRecord): string {
  return `${decodeApp(grant.appKey)} may ${grant.mode === "ro" ? "read" : "change"}`;
}
