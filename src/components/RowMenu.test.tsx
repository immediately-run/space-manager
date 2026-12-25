import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import RowMenu from "./RowMenu";

it("opens by Enter and ArrowDown, moves focus by arrow keys and restores it on Escape", async () => {
  const user = userEvent.setup();
  const run = vi.fn();
  render(<RowMenu label="Actions" items={[
    { id: "first", label: "First", onSelect: run },
    { id: "second", label: "Second", onSelect: run },
  ]} />);

  const trigger = screen.getByRole("button", { name: "Actions" });
  await user.tab();
  expect(trigger).toHaveFocus();
  await user.keyboard("{Enter}");
  expect(screen.getByRole("menuitem", { name: "First" })).toHaveFocus();
  await user.keyboard("{ArrowDown}");
  expect(screen.getByRole("menuitem", { name: "Second" })).toHaveFocus();
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  expect(trigger).toHaveFocus();
  await user.keyboard("{ArrowDown}{Enter}");
  expect(run).toHaveBeenCalledTimes(1);
  expect(trigger).toHaveFocus();
});
