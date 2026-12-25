import type { SpacesModeSpace } from "@immediately-run/sdk";
import { COPY } from "./copy";

export type SettingsContext = Pick<SpacesModeSpace, "role" | "kind">;

export const SETTINGS_SECTIONS = [
  {
    id: "sharing",
    title: COPY.sharing,
    visible: ({ kind, role }: SettingsContext) => kind === "shared" || (kind === "personal" && role === "owner"),
  },
  { id: "apps", title: COPY.apps, visible: () => true },
] as const;
