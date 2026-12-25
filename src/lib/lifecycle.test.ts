import type { SpaceInfo } from "@immediately-run/sdk";
import { MAX_SPACE_NAME_LENGTH } from "@immediately-run/platform-constants";
import { describe, expect, it } from "vitest";
import { COPY } from "../data/copy";
import { lifecycleActions, lifecycleFailure, renameError, withRemovals, type Lifecycles } from "./lifecycle";

const space: SpaceInfo = { spaceId: "s1", name: "Finance", role: "owner", owner: "github:1" };

describe("lifecycleActions", () => {
  it("lets the anchor owner delete and rename, never leave", () => {
    expect(lifecycleActions(space, "github:1")).toEqual(["delete", "rename"]);
  });

  it.each(["writer", "reader"] as const)("lets a %s only leave", (role) => {
    expect(lifecycleActions({ ...space, role }, "github:2")).toEqual(["leave"]);
    expect(lifecycleActions({ ...space, role })).toEqual(["leave"]);
  });

  it("lets an owner who did not create the space do all three", () => {
    expect(lifecycleActions(space, "github:2")).toEqual(["leave", "delete", "rename"]);
  });

  it("does not offer an owner Leave while either uid is unknown", () => {
    expect(lifecycleActions(space)).toEqual(["delete", "rename"]);
    expect(lifecycleActions({ role: "owner" }, "github:2")).toEqual(["delete", "rename"]);
  });

  it("offers nothing for a row without a role", () => {
    expect(lifecycleActions({ owner: "github:1" }, "github:2")).toEqual([]);
  });
});

describe("renameError", () => {
  it("refuses an empty name and one over the platform's bound, and says which", () => {
    expect(renameError("")).toBe(COPY.nameEmpty);
    expect(renameError("   ")).toBe(COPY.nameEmpty);
    expect(renameError("x".repeat(MAX_SPACE_NAME_LENGTH + 1))).toBe(COPY.nameTooLong(MAX_SPACE_NAME_LENGTH));
  });

  it("measures what the host will: the trimmed name", () => {
    expect(renameError(` ${"x".repeat(MAX_SPACE_NAME_LENGTH)} `)).toBeNull();
  });
});

it("names the reason for a refusal, and says nothing when the reader backed out", () => {
  expect(lifecycleFailure("leave", "owner-lockout")).toBe("Couldn’t leave this space. A space must keep an owner.");
  expect(lifecycleFailure("delete", "forbidden")).toBe("Couldn’t delete this space. Not allowed.");
  expect(lifecycleFailure("rename", "auth-required")).toBe("Couldn’t rename this space. Sign in and try again.");
  expect(lifecycleFailure("restore", "unknown")).toBe("Couldn’t restore this space.");
  expect(lifecycleFailure("leave", "cancelled")).toBeNull();
});

it("keeps a removed space in its place when a reload no longer lists it, and only once when it does", () => {
  const [a, b, c] = ["A", "B", "C"].map((name): SpaceInfo => ({ spaceId: name, name }));
  const lifecycles: Lifecycles<SpaceInfo> = {
    B: { status: "deleted", space: b },
    C: { status: "gone", line: "" },
  };
  expect(withRemovals([a], lifecycles)).toEqual([a, b]);
  expect(withRemovals([c, b, a], lifecycles)).toEqual([a, b, c]);
});
