import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Member, SpacesModeSpace } from "@immediately-run/sdk";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { COPY, UNDO_WINDOW_MS } from "../../data/copy";
import { doubles, live, pending, push, refusal, resetDoubles } from "../../test/sdkDouble";

vi.mock("@immediately-run/sdk", async () => (await import("../../test/sdkDouble")).sdkModule);

import SettingsSection from "../../regions/SettingsSection";

const owned: SpacesModeSpace = { id: "s1", name: "Notes", role: "owner", kind: "personal", root: null };
const joined: SpacesModeSpace = { ...owned, role: "writer", kind: "shared" };
const at = (space: SpacesModeSpace, section = "danger") =>
  ({ route: { spaceId: space.id, activity: "settings", section }, space }) as const;

beforeEach(() => {
  resetDoubles();
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => vi.useRealTimers());

function open(space: SpacesModeSpace) {
  live.mode = at(space);
  render(<SettingsSection />);
}
const button = (name: string) => screen.getByRole("button", { name });
const buttons = () => screen.getAllByRole("button").map((b) => b.textContent);
const click = (name: string) => act(async () => fireEvent.click(button(name)));

it("Delete asks first, then stands Undo in its place, which brings the space back", async () => {
  const user = userEvent.setup();
  const result = pending<void>();
  doubles.deleteSpace.mockReturnValue(result.promise);
  open(owned);
  expect(buttons()).toEqual(["Delete this space"]);
  await user.click(button("Delete this space"));
  expect(screen.getByText(COPY.removal.delete.question)).toBeInTheDocument();
  expect(doubles.deleteSpace).not.toHaveBeenCalled();
  await user.click(button("Delete"));
  expect(button("Deleting…")).toHaveFocus();
  await user.click(button("Deleting…"));
  expect(screen.queryByRole("group")).not.toBeInTheDocument();

  await act(async () => result.resolve());
  expect(doubles.deleteSpace).toHaveBeenCalledExactlyOnceWith("s1");
  expect(screen.getByRole("status")).toHaveTextContent("Notes was deleted.");
  expect(screen.getByRole("region", { name: "Danger" })).toHaveTextContent("Notes was deleted.");
  expect(button(COPY.undo)).toHaveFocus();
  await user.click(button(COPY.undo));
  expect(doubles.restoreSpace).toHaveBeenCalledExactlyOnceWith("s1");
  expect(screen.getByRole("status")).toHaveTextContent("Notes is back.");
  expect(button("Delete this space")).toHaveFocus();
  expect(doubles.navigateSpaces).not.toHaveBeenCalled();
});

it("offers no Undo once the window has closed", async () => {
  vi.useFakeTimers();
  open(owned);
  await click("Delete this space");
  await click("Delete");
  await act(() => vi.advanceTimersByTimeAsync(UNDO_WINDOW_MS - 1));
  expect(button(COPY.undo)).toBeInTheDocument();
  await act(() => vi.advanceTimersByTimeAsync(1));
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
  expect(screen.getByRole("region", { name: "Danger" })).toHaveTextContent("Notes was deleted.");
});

it("Leave goes back to the inventory once the host has let the reader go", async () => {
  const result = pending<void>();
  doubles.leaveSpace.mockReturnValue(result.promise);
  open(joined);
  expect(buttons()).toEqual(["Leave this space"]);
  await click("Leave this space");
  await click("Leave");
  expect(button("Leaving…")).toBeInTheDocument();
  expect(doubles.navigateSpaces).not.toHaveBeenCalled();
  await act(async () => result.resolve());
  expect(screen.getByRole("status")).toHaveTextContent("You left Notes.");
  expect(doubles.navigateSpaces).toHaveBeenCalledExactlyOnceWith({ spaceId: null, activity: "spaces" });
});

it("a Leave that settles after the reader opened another space does not move them", async () => {
  const result = pending<void>();
  doubles.leaveSpace.mockReturnValue(result.promise);
  open(joined);
  await click("Leave this space");
  await click("Leave");
  await push({ mode: at({ ...joined, id: "s2", name: "Other" }) });
  await act(async () => result.resolve());
  expect(doubles.navigateSpaces).not.toHaveBeenCalled();
  expect(screen.getByRole("status")).not.toHaveTextContent("You left Notes.");
  expect(button("Leave this space")).toBeInTheDocument();
});

it("a refusal brings the button back with the reason", async () => {
  doubles.leaveSpace.mockRejectedValue(refusal("forbidden"));
  open(joined);
  await click("Leave this space");
  await click("Leave");
  const line = "Couldn’t leave this space. Not allowed.";
  expect(screen.getByRole("region", { name: "Danger" })).toHaveTextContent(line);
  expect(screen.getByRole("status")).toHaveTextContent(line);
  expect(button("Leave this space")).toHaveAttribute("aria-disabled", "false");
  await click("Leave this space");
  expect(screen.getByRole("region", { name: "Danger" })).not.toHaveTextContent(line);
  expect(doubles.navigateSpaces).not.toHaveBeenCalled();
});

it("Undo survives a visit to another section", async () => {
  open(owned);
  await click("Delete this space");
  await click("Delete");
  await push({ mode: at(owned, "apps") });
  await push({ mode: at(owned) });
  expect(button(COPY.undo)).toBeInTheDocument();
});

const self: Member & { self: boolean } = { grantee: "user:u-me", principal: "user:u-me", role: "owner", self: true };
const coOwned: SpacesModeSpace = { ...owned, kind: "shared" };

it("offers Leave to an owner of a shared space only when someone else created it", async () => {
  doubles.getSpaceMembers.mockResolvedValue([self]);
  doubles.listAllSpaces.mockResolvedValue([{ spaceId: "s1", owner: "u-o" }, { spaceId: "s2", owner: "u-me" }]);
  open(coOwned);
  expect(await screen.findByRole("button", { name: "Leave this space" })).toBeInTheDocument();
  expect(buttons()).toEqual(["Leave this space", "Delete this space"]);
  await push({ mode: at({ ...coOwned, id: "s2" }) });
  expect(buttons()).toEqual(["Delete this space"]);
});

it("does not ask who the reader is for a private space, whose only owner created it", () => {
  open(owned);
  expect(doubles.getSpaceMembers).not.toHaveBeenCalled();
  expect(doubles.listAllSpaces).not.toHaveBeenCalled();
});

it("focus returns to the action that failed, not to the first one", async () => {
  doubles.getSpaceMembers.mockResolvedValue([self]);
  doubles.listAllSpaces.mockResolvedValue([{ spaceId: "s1", owner: "u-o" }]);
  doubles.deleteSpace.mockRejectedValue(refusal("unknown"));
  open(coOwned);
  await screen.findByRole("button", { name: "Leave this space" });
  await userEvent.click(button("Delete this space"));
  await userEvent.click(button("Delete"));
  expect(button("Delete this space")).toHaveFocus();
});
