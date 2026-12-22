import type { SpacesModeSpace } from "@immediately-run/sdk";

export type SettingsContext = Pick<SpacesModeSpace, "role" | "kind">;

export const SETTINGS_SECTIONS = [
  {
    id: "sharing",
    title: "Sharing",
    visible: ({ kind, role }: SettingsContext) => kind === "shared" || (kind === "personal" && role === "owner"),
  },
  { id: "apps", title: "Apps", visible: () => true },
] as const;
