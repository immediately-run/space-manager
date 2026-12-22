import type { GrantRecord } from "@immediately-run/sdk";
import { describe, expect, it } from "vitest";
import { grantRowLabel, grantsForSpace, resolveSection, visibleSections } from "./settings";

describe("settings", () => {
  it("hides Sharing on inconsistent private/non-owner input", () => {
    expect(visibleSections({ kind: "personal", role: "reader" }).map(({ id }) => id)).toEqual(["apps"]);
  });

  it("falls back to the first visible section for a missing or unknown id", () => {
    const visible = visibleSections({ kind: "personal", role: "owner" });
    expect(resolveSection("danger", visible)?.id).toBe("sharing");
    expect(resolveSection(undefined, visible)?.id).toBe("sharing");
    expect(resolveSection("apps", visible)?.id).toBe("apps");
    expect(resolveSection("danger", [])).toBeUndefined();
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
