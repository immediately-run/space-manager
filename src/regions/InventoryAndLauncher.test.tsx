// The panel and the main pane side by side, as the host shows them. Each lists the spaces for
// itself, so what one does reaches the other only through the route.
import { act, fireEvent, render, screen } from "@testing-library/react";
import type { SpacesModeState } from "@immediately-run/sdk";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { COPY, UNDO_WINDOW_MS } from "../data/copy";
import { LAST_RELIST_AT_MS, RELIST_AT_MS } from "../hooks/useRelistOnExit";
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
const remove = async (action: "leave" | "delete", name: string) => {
  await click("button", COPY.spaceActions(name));
  await click("menuitem", COPY.removal[action].label);
  await click("button", COPY.removal[action].label);
};

it("the main pane's count follows the panel when the open space is left", async () => {
  const left = pending<void>();
  doubles.leaveSpace.mockReturnValue(left.promise);
  await open();
  await remove("leave", "Finance");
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

it("the count is right again after an Undo at the end of its window", async () => {
  live.mode = at("s-eva");
  await open();
  await remove("delete", "Birthday");
  doubles.listAllSpaces.mockResolvedValue([finance]);
  await push({ mode: at(null) });
  await wait(UNDO_WINDOW_MS - 1);
  expect(screen.getByText("1 space.")).toBeInTheDocument();

  doubles.listAllSpaces.mockResolvedValue([mine, finance]);
  await click("button", COPY.undo);
  await wait(LAST_RELIST_AT_MS - UNDO_WINDOW_MS + 1);
  expect(names()).toEqual(["Birthday", "Finance"]);
  expect(screen.getByText("2 spaces.")).toBeInTheDocument();
});

it("stops reading once the space is off the list, until the last time", async () => {
  await open();
  doubles.listAllSpaces.mockClear().mockResolvedValue([mine]);
  await push({ mode: at(null) });
  // One step for each reading, so that each answer is on screen before the next is due.
  for (const ms of RELIST_AT_MS) await wait(ms);
  expect(doubles.listAllSpaces).toHaveBeenCalledOnce();
  await wait(10 * LAST_RELIST_AT_MS);
  expect(doubles.listAllSpaces).toHaveBeenCalledTimes(2);
});

it("reads the list when the space that closed was never on it", async () => {
  live.mode = at("s-new");
  render(<Launcher />);
  await wait(0);
  doubles.listAllSpaces.mockClear().mockResolvedValue([mine, finance, { ...mine, spaceId: "s-new" }]);
  await push({ mode: at(null) });
  await wait(RELIST_AT_MS[0]);
  expect(doubles.listAllSpaces).toHaveBeenCalledOnce();
  expect(screen.getByText("3 spaces.")).toBeInTheDocument();
});

it("reads a few times and no more when the space was only closed", async () => {
  await open();
  doubles.listAllSpaces.mockClear();
  await push({ mode: at(null) });
  await wait(10 * LAST_RELIST_AT_MS);
  expect(doubles.listAllSpaces).toHaveBeenCalledTimes(RELIST_AT_MS.length + 1);
  expect(screen.getByText("2 spaces.")).toBeInTheDocument();
});

it("keeps the count through a reading that failed, and reads again", async () => {
  await open();
  doubles.listAllSpaces.mockRejectedValueOnce(refusal("unavailable")).mockResolvedValue([mine]);
  await push({ mode: at(null) });
  await wait(RELIST_AT_MS[0]);
  expect(screen.getByText("2 spaces.")).toBeInTheDocument();
  expect(screen.getByText(COPY.pickASpace)).toBeInTheDocument();
  await wait(RELIST_AT_MS[1]);
  expect(screen.getByText("1 space.")).toBeInTheDocument();
});

it("goes on reading when the answer that the space is gone came too late to be shown", async () => {
  await open();
  const [first, second] = [pending<InventorySpace[]>(), pending<InventorySpace[]>()];
  doubles.listAllSpaces.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise).mockResolvedValue([mine]);
  await push({ mode: at(null) });
  for (const ms of RELIST_AT_MS.slice(0, 2)) await wait(ms);
  await act(async () => first.resolve([mine]));
  await act(async () => second.reject(refusal("unavailable")));
  expect(screen.getByText("2 spaces.")).toBeInTheDocument();
  await wait(RELIST_AT_MS[2]);
  expect(screen.getByText("1 space.")).toBeInTheDocument();
});

it.each(["forbidden", "auth-required"])("gives the count up when the host refuses a later reading (%s)", async (code) => {
  await open();
  doubles.listAllSpaces.mockRejectedValue(refusal(code));
  await push({ mode: at(null) });
  await wait(RELIST_AT_MS[0]);
  expect(screen.queryByText(COPY.pickASpace)).not.toBeInTheDocument();
});

it("counts a space once when a reading brings it before the create has answered", async () => {
  const created = pending<{ id: string; path: string }>();
  doubles.createSpace.mockReturnValue(created.promise);
  render(<Launcher />);
  await wait(0);
  await push({ mode: at(null) });
  await wait(RELIST_AT_MS[0]);
  await click("button", COPY.create);
  doubles.listAllSpaces.mockResolvedValue([mine, finance, { ...mine, spaceId: "s-new" }]);
  await wait(RELIST_AT_MS[1]);
  await act(async () => created.resolve({ id: "s-new", path: "/mnt/s-new" }));
  expect(screen.getByText("3 spaces.")).toBeInTheDocument();
});

it("counts a new space when a reading that began before the create ends without it", async () => {
  const early = pending<InventorySpace[]>();
  render(<Launcher />);
  await wait(0);
  doubles.listAllSpaces.mockReturnValueOnce(early.promise).mockResolvedValue([mine, finance, { ...mine, spaceId: "s-new" }]);
  await push({ mode: at(null) });
  await wait(RELIST_AT_MS[0]);
  await click("button", COPY.create);
  await act(async () => early.resolve([mine, finance]));
  expect(screen.getByText("3 spaces.")).toBeInTheDocument();
});

it("reads nothing when a space opens, and stops when another one does", async () => {
  await open();
  doubles.listAllSpaces.mockClear();
  await push({ mode: at("s-eva") });
  await wait(LAST_RELIST_AT_MS);
  expect(doubles.listAllSpaces).not.toHaveBeenCalled();

  await push({ mode: at(null) });
  await wait(RELIST_AT_MS[0]);
  await push({ mode: at("s-fin") });
  await wait(LAST_RELIST_AT_MS);
  expect(doubles.listAllSpaces).toHaveBeenCalledOnce();
});
