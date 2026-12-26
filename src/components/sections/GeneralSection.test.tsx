import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { SpacesModeSpace } from "@immediately-run/sdk";
import { MAX_SPACE_NAME_LENGTH } from "@immediately-run/platform-constants";
import { beforeEach, expect, it, vi } from "vitest";
import { COPY } from "../../data/copy";
import { doubles, live, pending, push, refusal, resetDoubles } from "../../test/sdkDouble";

vi.mock("@immediately-run/sdk", async () => (await import("../../test/sdkDouble")).sdkModule);

import SettingsSection from "../../regions/SettingsSection";

const space: SpacesModeSpace = { id: "s1", name: "Notes", role: "owner", kind: "personal", root: null };
const at = (shown: SpacesModeSpace, section = "general") =>
  ({ route: { spaceId: shown.id, activity: "settings", section }, space: shown }) as const;

beforeEach(() => {
  resetDoubles();
  live.mode = at(space);
});

const field = () => screen.getByRole("textbox", { name: COPY.nameLabel });
const heading = () => screen.getByRole("heading");
const retype = async (name: string) => {
  await userEvent.clear(field());
  if (name) await userEvent.type(field(), name);
};

it("sends the trimmed name, stays busy until the host answers, then shows it and says so", async () => {
  const result = pending<void>();
  doubles.renameSpace.mockReturnValue(result.promise);
  render(<SettingsSection />);
  expect(field()).toHaveValue("Notes");
  await retype("  Team notes ");
  await userEvent.click(screen.getByRole("button", { name: COPY.rename }));
  expect(doubles.renameSpace).toHaveBeenCalledExactlyOnceWith("s1", "Team notes");
  const busy = screen.getByRole("button", { name: COPY.renaming });
  expect(busy).toHaveFocus();
  expect(screen.getByRole("status")).toHaveTextContent(COPY.renaming);
  await userEvent.click(busy);
  expect(doubles.renameSpace).toHaveBeenCalledOnce();
  expect(heading()).toHaveTextContent("Notes");

  await act(async () => result.resolve());
  expect(heading()).toHaveTextContent("Team notes");
  expect(field()).toHaveValue("Team notes");
  expect(screen.getByRole("status")).toHaveTextContent("Renamed to Team notes.");
  expect(screen.getByRole("button", { name: COPY.rename })).toHaveFocus();
});

it("keeps what the reader types while a rename is under way", async () => {
  const result = pending<void>();
  doubles.renameSpace.mockReturnValue(result.promise);
  render(<SettingsSection />);
  await retype("Second");
  await userEvent.keyboard("{Enter}");
  await userEvent.type(field(), " thought");
  await act(async () => result.resolve());
  expect(heading()).toHaveTextContent("Second");
  expect(field()).toHaveValue("Second thought");
});

it("keeps the new name over the host's old one, through a second rename, until the host pushes another", async () => {
  render(<SettingsSection />);
  for (const name of ["Second", "Third"]) {
    await retype(name);
    await userEvent.keyboard("{Enter}");
    expect(heading()).toHaveTextContent(name);
  }
  await push({ mode: at(space, "sharing") });
  await push({ mode: at(space) });
  expect(heading()).toHaveTextContent("Third");
  await push({ mode: at({ ...space, name: "Renamed elsewhere" }) });
  expect(heading()).toHaveTextContent("Renamed elsewhere");
  expect(field()).toHaveValue("Renamed elsewhere");
});

it("shows the old name when the host pushes it back after the new one", async () => {
  render(<SettingsSection />);
  await retype("Second");
  await userEvent.keyboard("{Enter}");
  await push({ mode: at({ ...space, name: "Second" }) });
  await push({ mode: at(space) });
  expect(heading()).toHaveTextContent("Notes");
  expect(field()).toHaveValue("Notes");
});

it.each([
  ["", COPY.nameEmpty],
  ["x".repeat(MAX_SPACE_NAME_LENGTH + 1), COPY.nameTooLong(MAX_SPACE_NAME_LENGTH)],
])("does not send a name the host would refuse, and names the limit", async (name, line) => {
  render(<SettingsSection />);
  await retype(name);
  await userEvent.click(screen.getByRole("button", { name: COPY.rename }));
  expect(doubles.renameSpace).not.toHaveBeenCalled();
  expect(field()).toHaveFocus();
  expect(field()).toBeInvalid();
  expect(field()).toHaveAccessibleDescription(line);
  await userEvent.type(field(), "{Backspace}y");
  expect(field()).toBeValid();
});

it("a refusal keeps the old name and what the reader typed, with the reason", async () => {
  doubles.renameSpace.mockRejectedValue(refusal("forbidden"));
  render(<SettingsSection />);
  await retype("Mine now");
  await userEvent.click(screen.getByRole("button", { name: COPY.rename }));
  const line = "Couldn’t rename this space. Not allowed.";
  expect(heading()).toHaveTextContent("Notes");
  expect(field()).toHaveValue("Mine now");
  expect(field()).toHaveAccessibleDescription(line);
  expect(screen.getByRole("status")).toHaveTextContent(line);
});
