import { act, renderHook } from "@testing-library/react";
import type { SpaceInfo } from "@immediately-run/sdk";
import { beforeEach, expect, it, vi } from "vitest";
import { doubles, pending, refusal, resetDoubles } from "../test/sdkDouble";

vi.mock("@immediately-run/sdk", async () => (await import("../test/sdkDouble")).sdkModule);

import { useAnchorUid, useReaderUid } from "./useAnchorship";

beforeEach(resetDoubles);

it("never answers for one space with another's creator, however late the answers land", async () => {
  const first = pending<SpaceInfo[]>();
  const second = pending<SpaceInfo[]>();
  doubles.listAllSpaces.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
  const { result, rerender } = renderHook(({ id }) => useAnchorUid(id), { initialProps: { id: "s1" } });
  rerender({ id: "s2" });
  await act(async () => second.resolve([{ spaceId: "s2", owner: "u-2" }]));
  expect(result.current).toBe("u-2");
  await act(async () => first.resolve([{ spaceId: "s1", owner: "u-1" }]));
  expect(result.current).toBe("u-2");
  doubles.listAllSpaces.mockReturnValue(new Promise(() => {}));
  rerender({ id: "s3" });
  expect(result.current).toBeUndefined();
});

it("leaves the reader unknown when no row is marked, or the host refuses", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  doubles.getSpaceMembers.mockResolvedValueOnce([{ grantee: "user:u-1", principal: "user:u-1", role: "owner" }]);
  const { result, rerender } = renderHook(({ id }) => useReaderUid(id), { initialProps: { id: "s1" } });
  await act(async () => {});
  expect(result.current).toBeUndefined();
  doubles.getSpaceMembers.mockRejectedValueOnce(refusal("forbidden"));
  rerender({ id: "s2" });
  await act(async () => {});
  expect(result.current).toBeUndefined();
});
