import type { GrantRecord } from "@immediately-run/sdk";
import { describe, expect, it } from "vitest";
import { grantRowLabel, grantRows, grantsForSpace, resolveSection, visibleSections } from "./settings";

describe("settings", () => {
  it.each([
    ["personal", "owner", ["general", "sharing", "apps", "danger"]],
    ["shared", "owner", ["general", "sharing", "apps", "danger"]],
    ["shared", "writer", ["sharing", "apps", "danger"]],
    ["shared", "reader", ["sharing", "apps", "danger"]],
  ] as const)("a %s space shows its %s these sections, in this order", (kind, role, ids) => {
    expect(visibleSections({ kind, role }).map(({ id }) => id)).toEqual(ids);
  });

  it("hides Sharing on inconsistent private/non-owner input", () => {
    expect(visibleSections({ kind: "personal", role: "reader" }).map(({ id }) => id)).toEqual(["apps", "danger"]);
  });

  it("falls back to the first visible section for a missing or unknown id", () => {
    const visible = visibleSections({ kind: "personal", role: "owner" });
    expect(resolveSection("nowhere", visible)?.id).toBe("general");
    expect(resolveSection(undefined, visible)?.id).toBe("general");
    expect(resolveSection("apps", visible)?.id).toBe("apps");
    expect(resolveSection("danger", [])).toBeUndefined();
  });

  it("tells two programs of one repository apart", () => {
    const grant: GrantRecord = { appKey: "github__acme__notes", spaceId: "s1", mountId: "m1", mode: "ro" };
    expect(grantRowLabel({ ...grant, appKey: "github__acme__notes__viewer%5F2" })).toBe("acme/notes · viewer_2 may read");
    expect(grantRowLabel(grant)).toBe("acme/notes may read");
  });

  it("keeps every row its own key, also for two records that say the same", () => {
    const grant: GrantRecord = { appKey: "github__acme__notes", spaceId: "s1", mountId: "m1", mode: "ro" };
    const keys = grantRows([grant, grant, { ...grant, subtree: "a/" }], {}, 0).map(({ key }) => key);
    expect(new Set(keys).size).toBe(3);
  });

  it("filters SDK grant records by spaceId and labels their access modes", () => {
    const grants: GrantRecord[] = [
      { appKey: "github__acme__notes", spaceId: "s1", mountId: "m1", mode: "ro" },
      { appKey: "github__acme__edit", spaceId: "s2", mountId: "m2", mode: "rw" },
    ];
    expect(grantsForSpace(grants, "s1")).toEqual([grants[0]]);
    expect(grants.map(grantRowLabel)).toEqual(["acme/notes may read", "acme/edit may change"]);
  });
});
