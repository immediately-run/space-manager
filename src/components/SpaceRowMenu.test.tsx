// The row menu inside the inventory it acts on: the row is what shows a write's result.
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Invite, Member, SpacesModeState } from "@immediately-run/sdk";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { COPY, UNDO_WINDOW_MS } from "../data/copy";
import type { InventorySpace } from "../lib/inventory";
import { doubles, live, pending, push, refusal, resetDoubles } from "../test/sdkDouble";

vi.mock("@immediately-run/sdk", async () => (await import("../test/sdkDouble")).sdkModule);

import Inventory from "../regions/Inventory";

const mine: InventorySpace = { spaceId: "s-eva", name: "Birthday", role: "owner", owner: "u-me", kind: "personal" };
const finance: InventorySpace = { spaceId: "s-fin", name: "Finance", role: "writer", owner: "u-o", kind: "shared" };
const coOwned: InventorySpace = { spaceId: "s-str", name: "Strategy", role: "owner", owner: "u-o", kind: "shared" };
const invitation: Invite = { spaceId: "s-x", uid: "u-me", role: "reader", owner: "u-o", invitedBy: "u-o", name: "Theirs" };
const mode = (spaceId: string | null): SpacesModeState => ({ route: { spaceId, activity: "spaces" }, space: null });

beforeEach(() => {
  resetDoubles();
  vi.spyOn(console, "error").mockImplementation(() => {});
  doubles.listAllSpaces.mockResolvedValue([mine, finance, coOwned]);
});
afterEach(() => vi.useRealTimers());

const optionNames = () => screen.queryAllByRole("option").map((o) => o.querySelector(".inv-row-name")?.textContent);
const trigger = (name: string) => screen.getByRole("button", { name: COPY.spaceActions(name) });
const open = async () => {
  render(<Inventory />);
  await screen.findByRole("listbox");
};
/** Opens the row's menu and picks an action, which arms the confirmation. */
const pick = async (name: string, action: "leave" | "delete") => {
  await userEvent.click(trigger(name));
  await userEvent.click(screen.getByRole("menuitem", { name: COPY.removal[action].label }));
  return screen.getByRole("group", { name: COPY.removal[action].question });
};
const confirm = async (name: string, action: "leave" | "delete") =>
  userEvent.click(within(await pick(name, action)).getByRole("button", { name: COPY.removal[action].label }));

describe("the menu", () => {
  const actionsFor = async (name: string) => {
    await userEvent.click(trigger(name));
    const labels = screen.getAllByRole("menuitem").map((item) => item.textContent);
    await userEvent.keyboard("{Escape}");
    return labels;
  };

  it("offers Leave to a member and Delete to an owner, on every row and outside the options", async () => {
    await open();
    expect(await actionsFor("Birthday")).toEqual(["Delete"]);
    expect(await actionsFor("Finance")).toEqual(["Leave"]);
    expect(await actionsFor("Strategy")).toEqual(["Delete"]);
    expect(screen.getByRole("listbox")).not.toContainElement(trigger("Finance"));
    expect(doubles.navigateSpaces).not.toHaveBeenCalled();
  });

  it("offers Leave to an owner who is not the creator once the host says who the reader is", async () => {
    const own: Member & { self: boolean } = { grantee: "user:u-me", principal: "user:u-me", role: "owner", self: true };
    doubles.getSpaceMembers.mockResolvedValue([{ grantee: "user:u-o", principal: "user:u-o", role: "owner" }, own]);
    await open();
    expect(await actionsFor("Strategy")).toEqual(["Leave", "Delete"]);
    expect(await actionsFor("Birthday")).toEqual(["Delete"]);
    expect(doubles.getSpaceMembers).toHaveBeenCalledExactlyOnceWith("s-str");
  });

  it("shows on the row that is hovered, and on the active one while the list has focus", async () => {
    await open();
    const shown = () => ["Birthday", "Finance", "Strategy"].filter((name) => trigger(name).closest(".is-shown"));
    expect(shown()).toEqual([]);
    await userEvent.hover(screen.getByRole("option", { name: /Finance/ }));
    expect(shown()).toEqual(["Finance"]);
    await userEvent.unhover(screen.getByRole("option", { name: /Finance/ }));
    fireEvent.pointerLeave(screen.getByRole("listbox").parentElement!);
    expect(shown()).toEqual([]);
    act(() => screen.getByRole("listbox").focus());
    expect(shown()).toEqual(["Birthday"]);
  });

  it("only the active row's button is a tab stop, so Tab from the list goes to it and on past the rest", async () => {
    live.invites = [invitation];
    live.mode = mode("s-fin");
    await open();
    act(() => screen.getByRole("listbox").focus());
    await userEvent.tab();
    expect(trigger("Finance")).toHaveFocus();
    await userEvent.tab();
    expect(document.querySelector(".inv-invites")).toHaveFocus();
    await userEvent.tab({ shift: true });
    await userEvent.tab({ shift: true });
    expect(screen.getByRole("listbox")).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    await userEvent.tab();
    expect(trigger("Strategy")).toHaveFocus();
    expect(trigger("Finance")).toHaveAttribute("tabindex", "-1");
  });
});

describe("Leave", () => {
  it("asks first, stays in place while pending, then removes the row and says so, without listing again", async () => {
    const result = pending<void>();
    doubles.leaveSpace.mockReturnValue(result.promise);
    await open();
    await pick("Finance", "leave");
    expect(doubles.leaveSpace).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Leave" }));

    expect(doubles.leaveSpace).toHaveBeenCalledExactlyOnceWith("s-fin");
    expect(optionNames()).toEqual(["Birthday", "Finance", "Strategy"]);
    const row = screen.getByRole("option", { name: /Finance/ });
    expect(row).toHaveAttribute("aria-busy", "true");
    expect(screen.getByRole("button", { name: "Leaving…" })).toHaveFocus();
    await userEvent.click(row);
    await userEvent.click(row.querySelector(".inv-row-open")!);
    await userEvent.type(screen.getByRole("listbox"), "{Home}{ArrowDown}{Enter}", { skipClick: true });
    expect(doubles.navigateSpaces).not.toHaveBeenCalled();
    act(() => screen.getByRole("button", { name: "Leaving…" }).focus());

    await act(async () => result.resolve());
    expect(optionNames()).toEqual(["Birthday", "Strategy"]);
    expect(screen.getByRole("status")).toHaveTextContent("You left Finance.");
    expect(screen.getByRole("listbox")).toHaveFocus();
    expect(screen.queryByRole("button", { name: COPY.undo })).not.toBeInTheDocument();
    expect(doubles.listAllSpaces).toHaveBeenCalledOnce();
  });

  it("a refusal puts the row back with the reason, and focus on its menu", async () => {
    doubles.leaveSpace.mockRejectedValue(refusal("owner-lockout"));
    await open();
    await confirm("Finance", "leave");
    const line = "Couldn’t leave this space. A space must keep an owner.";
    expect(screen.getByText(line, { selector: ".inv-error" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(line);
    expect(screen.getByRole("option", { name: /Finance/ })).not.toHaveAttribute("aria-busy");
    expect(trigger("Finance")).toHaveFocus();
    // The reason goes away with the next try.
    await pick("Finance", "leave");
    expect(screen.queryByText(line, { selector: ".inv-error" })).not.toBeInTheDocument();
  });

  it.each(["{Enter}", "{Escape}"])("Cancel (%s) closes the question and returns focus to the menu button", async (key) => {
    await open();
    await pick("Finance", "leave");
    expect(screen.getByRole("button", { name: COPY.cancel })).toHaveFocus();
    await userEvent.keyboard(key);
    expect(screen.queryByRole("group")).not.toBeInTheDocument();
    expect(trigger("Finance")).toHaveFocus();
    expect(doubles.leaveSpace).not.toHaveBeenCalled();
    expect(doubles.navigateSpaces).not.toHaveBeenCalled();
  });

  it("gives up the selection before the host is asked, and only for the selected space", async () => {
    live.mode = mode("s-fin");
    await open();
    await confirm("Finance", "leave");
    expect(doubles.navigateSpaces).toHaveBeenCalledExactlyOnceWith({ spaceId: null, activity: "spaces" });
    expect(doubles.navigateSpaces.mock.invocationCallOrder[0]).toBeLessThan(doubles.leaveSpace.mock.invocationCallOrder[0]);
    await push({ mode: mode(null) });
    await confirm("Birthday", "delete");
    expect(doubles.navigateSpaces).toHaveBeenCalledOnce();
  });

  describe("when the host does not take the open space away", () => {
    const back = { spaceId: "s-fin", activity: "spaces" };
    /** Asks to leave the open Finance, and leaves the host's answer to the test. */
    const leaving = async (pushed: SpacesModeState | null = mode(null)) => {
      const result = pending<void>();
      doubles.leaveSpace.mockReturnValue(result.promise);
      live.mode = mode("s-fin");
      await open();
      await confirm("Finance", "leave");
      if (pushed) await push({ mode: pushed });
      doubles.navigateSpaces.mockClear();
      return (code: string) => act(async () => result.reject(refusal(code)));
    };

    it.each(["forbidden", "owner-lockout", "auth-required", "cancelled"])("goes back to it (%s)", async (code) => {
      const answer = await leaving();
      await answer(code);
      expect(doubles.navigateSpaces).toHaveBeenCalledExactlyOnceWith(back);
    });

    // The host may still take the space away, and the whole mode with it if it were open.
    it.each(["timeout", "unknown", "not-found"])("stays out of it when the answer does not say that it is still there (%s)", async (code) => {
      const answer = await leaving();
      await answer(code);
      expect(doubles.navigateSpaces).not.toHaveBeenCalled();
      expect(screen.getAllByText(COPY.lifecycleFailed.leave)).not.toHaveLength(0);
    });

    it("goes back even if the answer came before the route had moved", async () => {
      const answer = await leaving(null);
      await answer("cancelled");
      expect(doubles.navigateSpaces).toHaveBeenCalledExactlyOnceWith(back);
    });

    it.each<[string, SpacesModeState]>([
      ["another space", mode("s-eva")],
      ["another activity", { route: { spaceId: null, activity: "inbox" }, space: null }],
    ])("stays where the reader went meanwhile: %s", async (_, elsewhere) => {
      const answer = await leaving();
      await push({ mode: elsewhere });
      await answer("forbidden");
      expect(doubles.navigateSpaces).not.toHaveBeenCalled();
    });

    it("does not overrule a space the reader has asked for and the host has not opened yet", async () => {
      const answer = await leaving();
      await userEvent.click(screen.getByRole("option", { name: /Birthday/ }));
      await answer("forbidden");
      expect(doubles.navigateSpaces).toHaveBeenCalledExactlyOnceWith({ spaceId: "s-eva", activity: "spaces" });
    });

    it("opens nothing when the space was not the open one", async () => {
      doubles.leaveSpace.mockRejectedValue(refusal("forbidden"));
      live.mode = mode(null);
      await open();
      await confirm("Finance", "leave");
      expect(doubles.navigateSpaces).not.toHaveBeenCalled();
    });
  });
});

describe("Delete", () => {
  it("leaves Undo in the row's place, which brings the space back", async () => {
    await open();
    await confirm("Birthday", "delete");
    expect(doubles.deleteSpace).toHaveBeenCalledExactlyOnceWith("s-eva");
    expect(optionNames()).toEqual(["Finance", "Strategy"]);
    expect(screen.getByText("Birthday was deleted.", { selector: ".deleted-space p" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Birthday was deleted.");
    const undo = screen.getByRole("button", { name: COPY.undo });
    expect(undo).toHaveFocus();

    const result = pending<void>();
    doubles.restoreSpace.mockReturnValue(result.promise);
    await userEvent.click(undo);
    const busy = screen.getByRole("button", { name: COPY.restoring });
    await userEvent.click(busy);
    expect(doubles.restoreSpace).toHaveBeenCalledExactlyOnceWith("s-eva");
    await act(async () => result.resolve());
    expect(optionNames()).toEqual(["Birthday", "Finance", "Strategy"]);
    expect(screen.getByRole("status")).toHaveTextContent("Birthday is back.");
    expect(trigger("Birthday")).toHaveFocus();
    expect(doubles.listAllSpaces).toHaveBeenCalledOnce();
  });

  it("keeps Undo through a reload that no longer lists the space, and still brings it back", async () => {
    await open();
    await confirm("Birthday", "delete");
    doubles.listAllSpaces.mockResolvedValue([finance, coOwned]);
    await push({ mode: mode("s-new") });
    expect(doubles.listAllSpaces).toHaveBeenCalledTimes(2);
    await userEvent.click(screen.getByRole("button", { name: COPY.undo }));
    expect(optionNames()).toEqual(["Birthday", "Finance", "Strategy"]);
  });

  it("a list that was on its way when the space was left does not bring it back", async () => {
    await open();
    const late = pending<InventorySpace[]>();
    doubles.listAllSpaces.mockReturnValueOnce(late.promise).mockResolvedValue([mine, coOwned]);
    await push({ mode: mode("s-new") });
    await confirm("Finance", "leave");
    await act(async () => late.resolve([mine, finance, coOwned]));
    expect(optionNames()).toEqual(["Birthday", "Strategy"]);
  });

  it("shows a line once: in the row, or below the list when the row is gone", async () => {
    const { container } = render(<Inventory />);
    await screen.findByRole("listbox");
    const below = () => container.querySelector(".inv-status:not(.is-in-row)")?.textContent;
    await confirm("Birthday", "delete");
    expect(below()).toBeUndefined();
    await confirm("Finance", "leave");
    expect(below()).toBe("You left Finance.");
  });

  it("stops the window when the surface goes away", async () => {
    const { unmount } = render(<Inventory />);
    await screen.findByRole("listbox");
    await pick("Birthday", "delete");
    vi.useFakeTimers();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: COPY.removal.delete.label })));
    const clear = vi.spyOn(globalThis, "clearTimeout");
    unmount();
    expect(clear).toHaveBeenCalled();
  });

  it("the last space's row still offers Undo, and the empty sentence waits for the window to close", async () => {
    doubles.listAllSpaces.mockResolvedValue([mine]);
    await open();
    await confirm("Birthday", "delete");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(screen.queryByText(COPY.empty)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: COPY.undo })).toBeInTheDocument();
  });

  it("drops the row when the window closes, not before, and a failed undo opens a new window", async () => {
    await open();
    await pick("Birthday", "delete");
    vi.useFakeTimers();
    const click = (name: string) => act(async () => fireEvent.click(screen.getByRole("button", { name })));
    await click(COPY.removal.delete.label);
    await act(() => vi.advanceTimersByTimeAsync(UNDO_WINDOW_MS - 1));
    doubles.restoreSpace.mockRejectedValueOnce(refusal("forbidden"));
    await click(COPY.undo);
    expect(screen.getByText("Couldn’t restore this space. Not allowed.", { selector: ".deleted-error" })).toBeInTheDocument();
    expect(screen.getByRole("status").closest(".inv-status")).toHaveClass("is-in-row");
    await act(() => vi.advanceTimersByTimeAsync(UNDO_WINDOW_MS - 1));
    expect(screen.getByRole("button", { name: COPY.undo })).toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(1));
    expect(screen.queryByRole("button", { name: COPY.undo })).not.toBeInTheDocument();
    expect(screen.queryByText("Birthday was deleted.", { selector: ".deleted-space p" })).not.toBeInTheDocument();
    expect(optionNames()).toEqual(["Finance", "Strategy"]);
  });
});
