import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import { COPY } from "../data/copy";
import { jack, members, peopleMode } from "../test/peopleFixtures";
import { doubles, live, push, refusal, resetDoubles } from "../test/sdkDouble";

vi.mock("@immediately-run/sdk", async () => (await import("../test/sdkDouble")).sdkModule);
import MemberPane from "./Member";

const route = { ...peopleMode.route, member: "u-jack" };

beforeEach(() => {
  resetDoubles();
  live.mode = { ...peopleMode, route };
  doubles.getSpaceMembers.mockResolvedValue(members);
});

it("confirms Remove inline, and Cancel restores focus before removal can settle", async () => {
  const user = userEvent.setup();
  render(<MemberPane />);
  const trigger = await screen.findByRole("button", { name: COPY.memberActions });
  await user.click(trigger);
  await user.click(screen.getByRole("menuitem", { name: COPY.removeFromSpace }));
  const cancel = screen.getByRole("button", { name: COPY.cancel });
  expect(cancel).toHaveFocus();
  expect(screen.getByText(COPY.removeQuestion("@jack"))).toBeInTheDocument();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  await user.click(cancel);
  expect(trigger).toHaveFocus();
  expect(doubles.unshareSpace).not.toHaveBeenCalled();
  await user.click(trigger);
  await user.click(screen.getByRole("menuitem", { name: COPY.removeFromSpace }));
  await user.click(screen.getByRole("button", { name: COPY.remove }));
  expect(doubles.unshareSpace).toHaveBeenCalledWith("s1", "u-jack");
  expect(screen.getByText(COPY.pickMember)).toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent(COPY.removed);
  expect(doubles.getSpaceMembers).toHaveBeenCalledTimes(1);
  expect(doubles.listPendingInvites).not.toHaveBeenCalled();
});

it("disables the last owner's role and Remove, both with the lockout reason", async () => {
  live.mode = { ...peopleMode, route: { ...route, member: "u-bill" } };
  render(<MemberPane />);
  const role = await screen.findByRole("combobox", { name: COPY.role });
  expect(role).toBeDisabled();
  expect(role).toHaveAccessibleDescription(COPY.ownerLockout);
  await userEvent.click(screen.getByRole("button", { name: COPY.memberActions }));
  const remove = screen.getByRole("menuitem", { name: COPY.removeFromSpace });
  expect(remove).toHaveAttribute("aria-disabled", "true");
  expect(remove).toHaveAccessibleDescription(COPY.ownerLockout);
  await userEvent.click(remove);
  expect(screen.queryByRole("group")).not.toBeInTheDocument();
});

it("shows no selection for an unknown route uid, and no admin or Message verbs to a writer", async () => {
  live.mode = { ...peopleMode, route: { ...route, member: "unknown" }, space: { ...peopleMode.space!, role: "writer" } };
  render(<MemberPane />);
  expect(await screen.findByText(COPY.pickMember)).toBeInTheDocument();
  await push({ mode: { ...live.mode, route } });
  expect(screen.getByText(jack.role)).toBeInTheDocument();
  expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
  expect(doubles.getSpaceMembers).toHaveBeenCalledTimes(1);
});

it("updates the role in place, rolls back a refusal, and announces both settles", async () => {
  let settle!: () => void;
  doubles.setSpaceRole.mockReturnValueOnce(new Promise((resolve) => { settle = resolve; }));
  render(<MemberPane />);
  const select = await screen.findByRole("combobox");
  await userEvent.selectOptions(select, "reader");
  expect(select).toBeDisabled();
  expect(select).toHaveValue("reader");
  expect(doubles.setSpaceRole).toHaveBeenCalledWith("s1", "u-jack", "reader");
  await act(async () => settle());
  expect(select).toHaveValue("reader");
  expect(screen.getByRole("status")).toHaveTextContent(COPY.roleChanged);
  doubles.setSpaceRole.mockRejectedValueOnce(refusal("owner-lockout"));
  await userEvent.selectOptions(select, "owner");
  expect(select).toHaveValue("reader");
  expect(screen.getByRole("status")).toHaveTextContent(COPY.ownerLockout);
  expect(doubles.getSpaceMembers).toHaveBeenCalledTimes(1);
});
