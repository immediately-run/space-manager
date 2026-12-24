import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Member } from "@immediately-run/sdk";
import { beforeEach, expect, it, vi } from "vitest";
import { COPY } from "../data/copy";
import { deferred, jack, members, otherMode, peopleMode, sam } from "../test/peopleFixtures";
import { doubles, live, push, refusal, resetDoubles } from "../test/sdkDouble";

vi.mock("@immediately-run/sdk", async () => (await import("../test/sdkDouble")).sdkModule);
import People from "./People";

beforeEach(() => {
  resetDoubles();
  live.mode = peopleMode;
  doubles.getSpaceMembers.mockResolvedValue(members);
});

it("keeps invitations absent on Private, with unknown kind, and for shared non-owners", async () => {
  const space = peopleMode.space!;
  live.mode = { ...peopleMode, space: { ...space, kind: "personal" } };
  render(<People />);
  await screen.findByRole("listbox");
  expect(screen.queryByRole("button", { name: COPY.invite })).not.toBeInTheDocument();
  await push({ mode: { ...peopleMode, space: { ...space, kind: "personal", role: "reader" } } });
  expect(screen.queryByLabelText(COPY.handle)).not.toBeInTheDocument();
  await push({ mode: { ...peopleMode, space: null } });
  expect(screen.queryByLabelText(COPY.handle)).not.toBeInTheDocument();
  await push({ mode: { ...peopleMode, space: { ...space, role: "writer" } } });
  expect(screen.queryByLabelText(COPY.handle)).not.toBeInTheDocument();
  expect(doubles.listPendingInvites).not.toHaveBeenCalled();
  await push({ mode: peopleMode });
  expect(await screen.findByRole("button", { name: COPY.invite })).toHaveClass("btn");
});

it("selects a member by uid via mouse or keys, and a member-route push reloads members behind the list", async () => {
  const user = userEvent.setup();
  render(<People />);
  const list = await screen.findByRole("listbox");
  expect(screen.getByRole("option", { name: /@bill.*owner.*you/ })).toBeInTheDocument();
  await user.click(screen.getByRole("option", { name: /@jack/ }));
  expect(doubles.navigateSpaces).toHaveBeenLastCalledWith({ spaceId: "s1", activity: "people", member: "u-jack" });
  await push({ mode: { ...peopleMode, route: { ...peopleMode.route, member: "u-jack" } } });
  expect(screen.getByRole("listbox")).toBe(list);
  expect(within(list).getByRole("option", { selected: true })).toHaveTextContent("@jack");
  list.focus();
  await user.keyboard("{Home}{Enter}");
  expect(doubles.navigateSpaces).toHaveBeenLastCalledWith({ spaceId: "s1", activity: "people", member: "u-bill" });
  expect(doubles.getSpaceMembers).toHaveBeenCalledTimes(2);
  expect(doubles.listPendingInvites).toHaveBeenCalledTimes(1);
});

it("renders an invite immediately, then settles just the pending list and announces", async () => {
  const user = userEvent.setup();
  let settle!: () => void;
  doubles.inviteToSpace.mockReturnValue(new Promise((resolve) => { settle = resolve; }));
  doubles.listPendingInvites.mockResolvedValueOnce([]).mockResolvedValueOnce([sam]);
  render(<People />);
  await user.type(await screen.findByRole("textbox", { name: COPY.handle }), "@sam");
  await user.selectOptions(screen.getByRole("combobox"), "reader");
  await user.click(screen.getByRole("button", { name: COPY.invite }));
  expect(screen.getByText(/@sam · Inviting/)).toHaveAttribute("aria-busy", "true");
  expect(doubles.inviteToSpace).toHaveBeenCalledWith("s1", "sam", "reader");
  await act(async () => settle());
  expect(screen.getByText("@sam · invited by @bill")).toBeInTheDocument();
  expect(screen.queryByRole("option", { name: /@sam/ })).not.toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent(COPY.invited);
  expect(doubles.getSpaceMembers).toHaveBeenCalledTimes(1);
  expect(doubles.listPendingInvites).toHaveBeenCalledTimes(2);
});

it("restores the pending list and keeps the handle and reason on not-found", async () => {
  const user = userEvent.setup();
  doubles.inviteToSpace.mockRejectedValue(refusal("not-found"));
  doubles.listPendingInvites.mockResolvedValue([sam]);
  render(<People />);
  const input = await screen.findByRole("textbox", { name: COPY.handle });
  await user.type(input, "@unknown");
  await user.click(screen.getByRole("button", { name: COPY.invite }));
  expect(input).toHaveValue("@unknown");
  expect(input).toHaveAccessibleDescription(COPY.noUser("unknown"));
  expect(screen.getByRole("status")).toHaveTextContent(COPY.noUser("unknown"));
  expect(screen.getByText("@sam · invited by @bill")).toBeInTheDocument();
  expect(screen.queryByText(/@unknown · Inviting/)).not.toBeInTheDocument();
  expect(doubles.listPendingInvites).toHaveBeenCalledTimes(1);
});

it("revokes the visible offer in place and announces without refetching", async () => {
  doubles.listPendingInvites.mockResolvedValue([sam]);
  render(<People />);
  await userEvent.click(await screen.findByRole("button", { name: COPY.revoke }));
  expect(doubles.revokeInvite).toHaveBeenCalledWith("s1", "u-sam");
  expect(screen.queryByText("@sam · invited by @bill")).not.toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent(COPY.revoked);
  expect(doubles.listPendingInvites).toHaveBeenCalledTimes(1);
});

it("keeps the offer and names the failure when a revoke is refused", async () => {
  doubles.listPendingInvites.mockResolvedValue([sam]);
  doubles.revokeInvite.mockRejectedValue(refusal("forbidden"));
  render(<People />);
  await userEvent.click(await screen.findByRole("button", { name: COPY.revoke }));
  expect(screen.getByText("@sam · invited by @bill")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: COPY.revoke })).toBeEnabled();
  expect(screen.getByText(COPY.revokeFailed, { selector: ".people-message" })).toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent(COPY.revokeFailed);
});

it("keeps the offers already shown when the reload after an invite fails", async () => {
  const user = userEvent.setup();
  doubles.listPendingInvites.mockResolvedValueOnce([sam]).mockRejectedValueOnce(refusal("unavailable"));
  render(<People />);
  await user.type(await screen.findByRole("textbox", { name: COPY.handle }), "kim");
  await user.click(screen.getByRole("button", { name: COPY.invite }));
  expect(screen.getByRole("status")).toHaveTextContent(`${COPY.invited} ${COPY.pendingFailed}`);
  expect(screen.getByText("@sam · invited by @bill")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: COPY.revoke })).toBeEnabled();
  expect(screen.getByText(COPY.pendingFailed, { selector: ".people-message" })).toBeInTheDocument();
});

it("does not invite a current member, but does invite one the member pane has since removed", async () => {
  const user = userEvent.setup();
  render(<People />);
  const input = await screen.findByRole("textbox", { name: COPY.handle });
  await user.type(input, "@Jack{Enter}");
  expect(input).toHaveAccessibleDescription(COPY.alreadyMember("Jack"));
  expect(input).toHaveValue("@Jack");
  expect(doubles.inviteToSpace).not.toHaveBeenCalled();
  doubles.getSpaceMembers.mockResolvedValue([members[0]]);
  doubles.listPendingInvites.mockResolvedValue([{ ...sam, uid: "u-jack", login: "jack" }]);
  await user.type(input, "{Enter}");
  expect(doubles.inviteToSpace).toHaveBeenCalledWith("s1", "Jack", "writer");
  expect(screen.queryByRole("option", { name: /@jack/ })).not.toBeInTheDocument();
  expect(screen.getByText("@jack · invited by @bill")).toBeInTheDocument();
});

it("drops a removed member when the member pane clears the selection", async () => {
  live.mode = { ...peopleMode, route: { ...peopleMode.route, member: "u-jack" } };
  render(<People />);
  await screen.findByRole("option", { name: /@jack/ });
  doubles.getSpaceMembers.mockResolvedValue([members[0]]);
  await push({ mode: peopleMode });
  expect(screen.queryByRole("option", { name: /@jack/ })).not.toBeInTheDocument();
});

it("ignores an older members reply that lands after a newer one", async () => {
  const older = deferred<Member[]>();
  doubles.getSpaceMembers.mockReturnValueOnce(older.promise);
  render(<People />);
  await push({ mode: { ...peopleMode, route: { ...peopleMode.route, member: "u-bill" } } });
  expect(screen.getByRole("option", { name: /@jack/ })).toBeInTheDocument();
  await act(async () => older.resolve([members[0]]));
  expect(screen.getByRole("option", { name: /@jack/ })).toBeInTheDocument();
});

it("never shows one space's members, offers or late replies in another", async () => {
  const late = deferred<Member[]>();
  const next = deferred<Member[]>();
  doubles.getSpaceMembers.mockResolvedValueOnce(members).mockReturnValueOnce(late.promise).mockReturnValueOnce(next.promise);
  doubles.listPendingInvites.mockResolvedValueOnce([sam]).mockResolvedValue([]);
  render(<People />);
  await screen.findByText("@sam · invited by @bill");
  await push({ mode: { ...peopleMode, route: { ...peopleMode.route, member: "u-jack" } } });
  await push({ mode: otherMode });
  expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  expect(screen.getByText(COPY.loading)).toBeInTheDocument();
  expect(screen.queryByText("@sam · invited by @bill")).not.toBeInTheDocument();
  await act(async () => late.resolve(members));
  expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  await act(async () => next.resolve([jack]));
  expect(within(screen.getByRole("listbox")).getAllByRole("option")).toHaveLength(1);
});

it("offers no invitations while the pushed space is not the routed one", async () => {
  live.mode = { ...otherMode, space: peopleMode.space };
  render(<People />);
  await screen.findByRole("listbox");
  expect(screen.queryByLabelText(COPY.handle)).not.toBeInTheDocument();
});

it("draws an https avatar, and initials for any other URL", async () => {
  doubles.getSpaceMembers.mockResolvedValue([
    { ...members[0], avatarUrl: "https://example.com/bill.png" },
    { ...jack, avatarUrl: "javascript:alert(1)" },
  ]);
  render(<People />);
  const bill = await screen.findByRole("option", { name: /@bill/ });
  expect(bill.querySelector("img")).toHaveAttribute("src", "https://example.com/bill.png");
  const other = screen.getByRole("option", { name: /@jack/ });
  expect(other.querySelector("img")).toBeNull();
  expect(other).toHaveTextContent("JA");
});
