import type { SpacesModeSpace } from "@immediately-run/sdk";
import { lifecycleActions, removalsOf } from "../lib/lifecycle";
import { COPY } from "./copy";

export type SettingsContext = Pick<SpacesModeSpace, "role" | "kind">;

export const SETTINGS_SECTIONS = [
  { id: "general", title: COPY.general, visible: (ctx: SettingsContext) => lifecycleActions(ctx).includes("rename") },
  {
    id: "sharing",
    title: COPY.sharing,
    visible: ({ kind, role }: SettingsContext) => kind === "shared" || (kind === "personal" && role === "owner"),
  },
  { id: "apps", title: COPY.apps, visible: () => true },
  { id: "danger", title: COPY.danger, visible: (ctx: SettingsContext) => removalsOf(lifecycleActions(ctx)).length > 0 },
] as const;
