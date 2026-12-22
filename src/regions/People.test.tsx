import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import { COPY } from "../data/copy";
import { members, peopleMode, sam } from "../test/peopleFixtures";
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

it("selects a member by uid via mouse or keys without reloading on a member-route push", async () => {
  const user = userEvent.setup();
  render(<People />);
  const list = await screen.findByRole("listbox");
  expect(screen.getByRole("option", { name: /@bill.*owner.*you/ })).toBeInTheDocument();
  await user.click(screen.getByRole("option", { name: /@jack/ }));
  expect(doubles.navigateSpaces).toHaveBeenLastCalledWith({ spaceId: "s1", activity: "people", member: "u-jack" });
  await push({ mode: { ...peopleMode, route: { ...peopleMode.route, member: "u-jack" } } });
  expect(within(list).getByRole("option", { selected: true })).toHaveTextContent("@jack");
  list.focus();
  await user.keyboard("{Home}{Enter}");
  expect(doubles.navigateSpaces).toHaveBeenLastCalledWith({ spaceId: "s1", activity: "people", member: "u-bill" });
  expect(doubles.getSpaceMembers).toHaveBeenCalledTimes(1);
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
