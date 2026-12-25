// The regions this app is bound at, and which view each one renders. The host names the
// region; this is the one place the app spells those names.

export const REGION = {
  inventory: "panel.spaces.inventory",
  launcher: "mainpane.spaces.launcher",
  people: "panel.spaces.people",
  member: "mainpane.spaces.member",
  panel: "panel.spaces",
  settingsSections: "panel.spaces.settings",
  settingsSection: "mainpane.spaces.section",
} as const;

export type RegionView = keyof typeof REGION;

/**
 * The view for a region. `null` (plain `vite dev`, or a host that does not report the
 * region) and any region this app does not know render the inventory.
 */
export function viewForRegion(region: string | null): RegionView {
  switch (region) {
    case REGION.launcher:
      return "launcher";
    case REGION.people:
      return "people";
    case REGION.member:
      return "member";
    case REGION.panel:
      return "panel";
    case REGION.settingsSections:
      return "settingsSections";
    case REGION.settingsSection:
      return "settingsSection";
    default:
      return "inventory";
  }
}
