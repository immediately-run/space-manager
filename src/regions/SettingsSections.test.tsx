import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { COPY } from "../data/copy";
import { doubles, live, push, refusal, resetDoubles } from "../test/sdkDouble";

vi.mock("@immediately-run/sdk", async () => (await import("../test/sdkDouble")).sdkModule);

import SettingsSections from "./SettingsSections";

beforeEach(resetDoubles);

describe("SettingsSections", () => {
  it.each([
    ["personal", "owner", ["General", "Sharing", "Apps", "Danger"]],
    ["shared", "reader", ["Sharing", "Apps", "Danger"]],
  ] as const)(
    "lists the sections of a %s %s, and falls back to the first for an unknown one",
    (kind, role, titles) => {
      live.mode = {
        route: { spaceId: "s1", activity: "settings", section: "nowhere" },
        space: { id: "s1", name: "Notes", role, kind, root: null },
      };
      render(<SettingsSections />);
      expect(screen.getByRole("listbox", { name: "/SETTINGS" })).toBeInTheDocument();
      expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual(titles);
      expect(screen.getByRole("option", { name: titles[0], selected: true })).toBeInTheDocument();
    },
  );

  it("asks the host to select a section and takes selection from the pushed route", async () => {
    live.mode = {
      route: { spaceId: "s1", activity: "settings", section: "sharing" },
      space: { id: "s1", name: "Notes", role: "owner", kind: "personal", root: null },
    };
    render(<SettingsSections />);
    const user = userEvent.setup();
    await user.tab();
    await user.keyboard("{ArrowDown}{Enter}");
    expect(doubles.navigateSpaces).toHaveBeenCalledWith({ spaceId: "s1", activity: "settings", section: "apps" });
    expect(screen.getByRole("option", { name: "Sharing", selected: true })).toBeInTheDocument();
    await push({ mode: { ...live.mode, route: { spaceId: "s1", activity: "settings", section: "apps" } } });
    expect(screen.getByRole("option", { name: "Apps", selected: true })).toBeInTheDocument();
    await user.click(screen.getByRole("option", { name: "Sharing" }));
    expect(doubles.navigateSpaces).toHaveBeenLastCalledWith({ spaceId: "s1", activity: "settings", section: "sharing" });
  });

  it("says so when the host refuses to open a section", async () => {
    live.mode = {
      route: { spaceId: "s1", activity: "settings", section: "sharing" },
      space: { id: "s1", name: "Notes", role: "owner", kind: "personal", root: null },
    };
    doubles.navigateSpaces.mockRejectedValue(refusal("forbidden"));
    render(<SettingsSections />);
    await userEvent.click(screen.getByRole("option", { name: "Apps" }));
    expect(screen.getByRole("status")).toHaveTextContent(COPY.sectionFailed);
    expect(screen.getByRole("option", { name: "Sharing", selected: true })).toBeInTheDocument();
    doubles.navigateSpaces.mockResolvedValue(undefined);
    await userEvent.click(screen.getByRole("option", { name: "Apps" }));
    expect(screen.getByRole("status").textContent).toBe("");
  });
});
