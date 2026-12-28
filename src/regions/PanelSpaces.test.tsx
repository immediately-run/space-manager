// The edit-mode panel, driven against the SDK double.
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Invite, SpaceInfo } from "@immediately-run/sdk";
import type { InventorySpace } from "../lib/inventory";
import { doubles, push, resetDoubles } from "../test/sdkDouble";

vi.mock("@immediately-run/sdk", async () => (await import("../test/sdkDouble")).sdkModule);

import PanelSpaces from "./PanelSpaces";

const ownedSpace: SpaceInfo = { spaceId: "s1", name: "My space", role: "owner" };
const sharedDocsInvite: Invite = { spaceId: "s9", uid: "u-me", role: "reader", owner: "u-owner", invitedBy: "u-owner", name: "Shared docs" };

beforeEach(() => {
  resetDoubles();
});

describe("PanelSpaces — the Invitations inbox", () => {
  it("renders a live invite; Accept calls acceptInvite, then the row is gone (live) and the space appears", async () => {
    const user = userEvent.setup();
    // After accept the host pushes the emptied inbox, and the spaces list gains the space.
    doubles.acceptInvite.mockImplementation(async () => {
      await push({ invites: [] });
    });
    doubles.listAllSpaces
      .mockResolvedValueOnce([])
      .mockResolvedValue([{ spaceId: "s9", name: "Shared docs", role: "reader" }]);

    render(<PanelSpaces />);
    await push({ invites: [sharedDocsInvite] });
    await screen.findByText("Invitations");
    expect(screen.getByText(/invited you to/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Accept" }));
    await waitFor(() => expect(doubles.acceptInvite).toHaveBeenCalledWith("s9"));
    await waitFor(() => expect(screen.queryByText("Invitations")).not.toBeInTheDocument());
    expect(await screen.findByText("Shared docs")).toBeInTheDocument();
  });

  it("Decline calls declineInvite and the row leaves the inbox (live) with no space added", async () => {
    const user = userEvent.setup();
    doubles.declineInvite.mockImplementation(async () => {
      await push({ invites: [] });
    });

    render(<PanelSpaces />);
    await push({ invites: [sharedDocsInvite] });
    await screen.findByText("Invitations");
    await user.click(screen.getByRole("button", { name: "Decline" }));

    await waitFor(() => expect(doubles.declineInvite).toHaveBeenCalledWith("s9"));
    await waitFor(() => expect(screen.queryByText("Invitations")).not.toBeInTheDocument());
    expect(screen.queryByText("Shared docs")).not.toBeInTheDocument();
  });

  it("an invite pushed while the panel is open appears without a reload", async () => {
    render(<PanelSpaces />);
    await screen.findByText("No spaces yet. Apps create them on demand.");
    expect(screen.queryByText("Invitations")).not.toBeInTheDocument();
    await push({ invites: [sharedDocsInvite] });
    expect(await screen.findByText("Invitations")).toBeInTheDocument();
    expect(doubles.listAllSpaces).toHaveBeenCalledTimes(1);
  });

  it("an invite whose name/invitedBy contains markup renders as inert text (escaped)", async () => {
    const markup = '<img src=x onerror="alert(1)">';
    const { container } = render(<PanelSpaces />);
    await push({ invites: [{ ...sharedDocsInvite, invitedBy: markup, name: markup }] });
    await screen.findByText("Invitations");
    expect(screen.getByText(/invited you to/i).textContent).toContain(markup);
    expect(container.querySelector('img[src="x"]')).toBeNull();
  });

  it("an invitation shows the initial of the space, and never loads a picture from the web", async () => {
    const { container } = render(<PanelSpaces />);
    await push({
      invites: [
        { ...sharedDocsInvite, name: " élan", avatarUrl: "https://pictures.example/a.png" },
        { ...sharedDocsInvite, spaceId: "s10", name: "😀 fun", avatarUrl: "javascript:alert(1)" },
        { ...sharedDocsInvite, spaceId: "s11", name: undefined },
      ],
    });
    await screen.findByText("Invitations");
    expect([...container.querySelectorAll(".sm-av")].map((mark) => mark.textContent)).toEqual(["É", "😀", "U"]);
    expect(container.querySelector("img")).toBeNull();
    expect(container.innerHTML).not.toContain("pictures.example");
  });
});

describe("PanelSpaces — the narrow panel", () => {
  it("the narrow panel.spaces layout exposes no admin or setup verb, but browses and shows invitations", async () => {
    doubles.listAllSpaces.mockResolvedValue([ownedSpace]);
    render(<PanelSpaces />);
    expect(await screen.findByText("My space")).toBeInTheDocument();
    expect(screen.queryByText("Manage")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Connect Google Drive" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Create a space" })).not.toBeInTheDocument();
    await push({ invites: [sharedDocsInvite] });
    expect(await screen.findByText("Invitations")).toBeInTheDocument();
  });

  it("marks only shared spaces; personal is the unmarked default", async () => {
    const listed: InventorySpace[] = [
      { spaceId: "s1", name: "Mine", role: "owner", kind: "personal" },
      { spaceId: "s2", name: "Ours", role: "owner", kind: "shared" },
      { spaceId: "s3", name: "Legacy", role: "owner" },
    ];
    doubles.listAllSpaces.mockResolvedValue(listed);
    render(<PanelSpaces />);
    const row = async (name: string) => (await screen.findByText(name)).closest("li") as HTMLElement;
    expect(within(await row("Ours")).getByText("shared")).toBeInTheDocument();
    expect(within(await row("Mine")).queryByText("shared")).not.toBeInTheDocument();
    expect(within(await row("Legacy")).queryByText("shared")).not.toBeInTheDocument();
  });
});
