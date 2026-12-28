import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import { COPY } from "../data/copy";
import { deferred, jack, members, otherMode, peopleMode } from "../test/peopleFixtures";
import { doubles, live, push, refusal, resetDoubles } from "../test/sdkDouble";

vi.mock("@immediately-run/sdk", async () => (await import("../test/sdkDouble")).sdkModule);
import MemberPane from "./Member";

const pane = () => screen.getByRole("region", { name: COPY.peopleHeading });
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
  expect(pane()).toHaveFocus();
  expect(doubles.navigateSpaces).toHaveBeenCalledWith({ spaceId: "s1", activity: "people" });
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
  expect(pane()).toHaveFocus();
  await act(async () => settle());
  expect(select).toHaveFocus();
  expect(select).toHaveValue("reader");
  expect(screen.getByRole("status")).toHaveTextContent(COPY.roleChanged);
  doubles.setSpaceRole.mockRejectedValueOnce(refusal("owner-lockout"));
  await userEvent.selectOptions(select, "owner");
  expect(select).toHaveValue("reader");
  expect(screen.getByRole("status")).toHaveTextContent(COPY.ownerLockout);
  expect(doubles.getSpaceMembers).toHaveBeenCalledTimes(1);
});

const confirmRemove = async () => {
  await userEvent.click(await screen.findByRole("button", { name: COPY.memberActions }));
  await userEvent.click(screen.getByRole("menuitem", { name: COPY.removeFromSpace }));
  await userEvent.click(screen.getByRole("button", { name: COPY.remove }));
};

it("keeps a member whose removal is refused, on that member only, and returns focus to the menu", async () => {
  doubles.unshareSpace.mockRejectedValue(refusal("unavailable"));
  render(<MemberPane />);
  await confirmRemove();
  expect(screen.getByRole("heading", { name: "@jack" })).toBeInTheDocument();
  expect(screen.getByText(COPY.removeFailed, { selector: ".people-message" })).toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent(COPY.removeFailed);
  expect(screen.getByRole("button", { name: COPY.memberActions })).toHaveFocus();
  expect(doubles.navigateSpaces).not.toHaveBeenCalled();
  await push({ mode: { ...peopleMode, route: { ...route, member: "u-bill" } } });
  expect(screen.getByRole("heading", { name: "@bill" })).toBeInTheDocument();
  expect(screen.queryByText(COPY.removeFailed, { selector: ".people-message" })).not.toBeInTheDocument();
});

it("leaves the reader on the member they moved to while a removal was running", async () => {
  const removal = deferred<void>();
  doubles.unshareSpace.mockReturnValue(removal.promise);
  render(<MemberPane />);
  await confirmRemove();
  await push({ mode: { ...peopleMode, route: { ...route, member: "u-bill" } } });
  await act(async () => removal.resolve());
  expect(screen.getByRole("heading", { name: "@bill" })).toBeInTheDocument();
  expect(doubles.navigateSpaces).not.toHaveBeenCalled();
});

it("keeps a write's result over a reload that started before it settled", async () => {
  const write = deferred<void>();
  const reload = deferred<typeof members>();
  doubles.setSpaceRole.mockReturnValue(write.promise);
  render(<MemberPane />);
  await userEvent.selectOptions(await screen.findByRole("combobox"), "reader");
  doubles.getSpaceMembers.mockReturnValueOnce(reload.promise);
  await push({ mode: { ...peopleMode, route: { ...route, member: "u-bill" } } });
  await act(async () => write.resolve());
  await act(async () => reload.resolve(members));
  doubles.getSpaceMembers.mockReturnValueOnce(deferred<typeof members>().promise);
  await push({ mode: { ...peopleMode, route } });
  expect(screen.getByRole("combobox")).toHaveValue("reader");
});

it("never lands one space's write in another space's pane", async () => {
  const write = deferred<void>();
  doubles.setSpaceRole.mockReturnValue(write.promise);
  render(<MemberPane />);
  await userEvent.selectOptions(await screen.findByRole("combobox"), "reader");
  await push({ mode: { ...otherMode, route: { ...otherMode.route, member: "u-jack" } } });
  expect(screen.getByRole("combobox")).toHaveValue("writer");
  expect(screen.getByRole("combobox")).toBeEnabled();
  await act(async () => write.resolve());
  expect(screen.getByRole("combobox")).toHaveValue("writer");
  expect(screen.getByRole("status")).toHaveTextContent(/^$/);
});

it("offers no admin verbs while the pushed space is not the routed one", async () => {
  // `self` is absent, as from an older host, so only the pushed space could grant the verbs.
  doubles.getSpaceMembers.mockResolvedValue([jack]);
  live.mode = { route: { ...otherMode.route, member: "u-jack" }, space: peopleMode.space };
  render(<MemberPane />);
  expect(await screen.findByText(jack.role)).toBeInTheDocument();
  expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});
