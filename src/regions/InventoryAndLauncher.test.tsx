// The panel and the main pane side by side, as the host shows them. Each lists the spaces for
// itself, so what one does reaches the other only through the route.
import { act, fireEvent, render, screen } from "@testing-library/react";
import type { SpacesModeState } from "@immediately-run/sdk";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { COPY } from "../data/copy";
import { RELIST_AT_MS } from "../hooks/useRelistOnExit";
import type { InventorySpace } from "../lib/inventory";
import { doubles, live, pending, push, refusal, resetDoubles } from "../test/sdkDouble";

vi.mock("@immediately-run/sdk", async () => (await import("../test/sdkDouble")).sdkModule);

import Inventory from "./Inventory";
import Launcher from "./Launcher";

const mine: InventorySpace = { spaceId: "s-eva", name: "Birthday", role: "owner", owner: "u-me", kind: "personal" };
const finance: InventorySpace = { spaceId: "s-fin", name: "Finance", role: "writer", owner: "u-o", kind: "shared" };
const at = (spaceId: string | null): SpacesModeState => ({ route: { spaceId, activity: "spaces" }, space: null });
/** Waits this long, and lets what became due settle. */
const wait = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

beforeEach(() => {
  vi.useFakeTimers();
  resetDoubles();
  vi.spyOn(console, "error").mockImplementation(() => {});
  doubles.listAllSpaces.mockResolvedValue([mine, finance]);
  live.mode = at("s-fin");
});
afterEach(() => vi.useRealTimers());

const open = async () => {
  render(<><Inventory /><Launcher /></>);
  await wait(0);
};
const names = () => screen.getAllByRole("option").map((o) => o.querySelector(".inv-row-name")?.textContent);
const click = (role: string, name: string) => act(async () => fireEvent.click(screen.getByRole(role, { name })));
const leaveFinance = async () => {
  await click("button", COPY.spaceActions("Finance"));
  await click("menuitem", COPY.removal.leave.label);
  await click("button", COPY.removal.leave.label);
};

it("the main pane's count follows the panel when the open space is left", async () => {
  const left = pending<void>();
  doubles.leaveSpace.mockReturnValue(left.promise);
  await open();
  await leaveFinance();
  // The route moves first, so the first reading still has the space.
  await push({ mode: at(null) });
  await wait(RELIST_AT_MS[0]);
  expect(screen.getByText("2 spaces.")).toBeInTheDocument();

  doubles.listAllSpaces.mockResolvedValue([mine]);
  await act(async () => left.resolve());
  await wait(RELIST_AT_MS[1]);
  expect(names()).toEqual(["Birthday"]);
  expect(screen.getByText("1 space.")).toBeInTheDocument();
});

it("stops reading once the space is off the list", async () => {
  await open();
  doubles.listAllSpaces.mockClear().mockResolvedValue([mine]);
  await push({ mode: at(null) });
  // One step for each reading, so that each answer is on screen before the next is due.
  for (const ms of RELIST_AT_MS) await wait(ms);
  expect(doubles.listAllSpaces).toHaveBeenCalledOnce();
});

it("reads a few times and no more when the space was only closed", async () => {
  await open();
  doubles.listAllSpaces.mockClear();
  await push({ mode: at(null) });
  await wait(10 * RELIST_AT_MS.at(-1)!);
  expect(doubles.listAllSpaces).toHaveBeenCalledTimes(RELIST_AT_MS.length);
  expect(screen.getByText("2 spaces.")).toBeInTheDocument();
});

it("reads again after a reading that failed", async () => {
  await open();
  doubles.listAllSpaces.mockRejectedValueOnce(refusal("unavailable")).mockResolvedValue([mine]);
  await push({ mode: at(null) });
  await wait(RELIST_AT_MS[0]);
  expect(screen.queryByText(/^\d+ spaces?\.$/)).not.toBeInTheDocument();
  await wait(RELIST_AT_MS[1]);
  expect(screen.getByText("1 space.")).toBeInTheDocument();
});

it("reads nothing when a space opens, and stops when another one does", async () => {
  await open();
  doubles.listAllSpaces.mockClear();
  await push({ mode: at("s-eva") });
  await wait(RELIST_AT_MS.at(-1)!);
  expect(doubles.listAllSpaces).not.toHaveBeenCalled();

  await push({ mode: at(null) });
  await wait(RELIST_AT_MS[0]);
  await push({ mode: at("s-fin") });
  await wait(RELIST_AT_MS.at(-1)!);
  expect(doubles.listAllSpaces).toHaveBeenCalledOnce();
});
