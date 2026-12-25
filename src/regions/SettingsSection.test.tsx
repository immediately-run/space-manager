import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { GrantRecord, SpacesModeSpace } from "@immediately-run/sdk";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { COPY } from "../data/copy";
import { answer, doubles, live, push, refusal, refuse, resetDoubles } from "../test/sdkDouble";

vi.mock("@immediately-run/sdk", async () => (await import("../test/sdkDouble")).sdkModule);

import SettingsSection from "./SettingsSection";

const owner: SpacesModeSpace = { id: "s1", name: "Team notes", role: "owner", kind: "personal", root: null };
const reader: SpacesModeSpace = { ...owner, role: "reader", kind: "shared" };
const grants: GrantRecord[] = [
  { appKey: "github__acme__notes", spaceId: "s1", mountId: "m1", mode: "ro", subtree: "drafts/" },
  { appKey: "github__acme__edit", spaceId: "s1", mountId: "m1", mode: "rw" },
  { appKey: "github__other__space", spaceId: "s2", mountId: "m2", mode: "rw" },
];

beforeEach(() => {
  resetDoubles();
  doubles.listGrants.mockResolvedValue(grants);
});

function openSection(space: SpacesModeSpace, section?: string) {
  live.mode = { route: { spaceId: space.id, activity: "settings", section }, space };
  return render(<SettingsSection />);
}

function pending<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

describe("SettingsSection — Sharing", () => {
  it("makes one host conversion request after confirmation and announces the committed result", async () => {
    const user = userEvent.setup();
    const result = pending<ReturnType<typeof answer>>();
    doubles.hostRequest.mockReturnValue(result.promise);
    openSection(owner, "danger");
    const trigger = screen.getByRole("button", { name: "Convert to shared…" });
    expect(screen.getByText("Private. Only you have access.")).toBeInTheDocument();
    await user.click(trigger);
    expect(trigger).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByText(/Convert “Team notes” to shared\? This can’t be undone/)).toBeInTheDocument();
    expect(doubles.hostRequest).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Convert to shared" }));
    expect(trigger).toHaveTextContent("Converting…");
    expect(trigger).toHaveFocus();
    await user.click(trigger);
    expect(screen.queryByRole("group")).not.toBeInTheDocument();
    expect(doubles.hostRequest).toHaveBeenCalledExactlyOnceWith(
      "spaces", "convertToShared", [{ spaceId: "s1", confirm: true }],
    );
    await act(async () => result.resolve(answer({ ok: true })));
    expect(screen.getByRole("status")).toHaveTextContent("This space is shared.");
    expect(trigger).not.toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Sharing" })).toHaveFocus();
  });

  it.each(["{Enter}", "{Escape}"])("Cancel (%s) restores the box and moves focus back", async (key) => {
    const user = userEvent.setup();
    openSection(owner);
    const trigger = screen.getByRole("button", { name: "Convert to shared…" });
    await user.click(trigger);
    expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();
    await user.keyboard(key);
    expect(screen.queryByRole("group")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
    expect(trigger).toHaveAttribute("aria-disabled", "false");
    expect(doubles.hostRequest).not.toHaveBeenCalled();
  });

  it("shows only the shared statement to a reader", () => {
    openSection(reader);
    expect(screen.getByText("This space is shared.")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  const confirmConversion = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click(screen.getByRole("button", { name: "Convert to shared…" }));
    await user.click(screen.getByRole("button", { name: "Convert to shared" }));
  };
  const show = (space: SpacesModeSpace, section?: string) =>
    push({ mode: { route: { spaceId: space.id, activity: "settings", section }, space } });

  it.each([["forbidden", COPY.convertForbidden], ["unknown", COPY.convertFailed]])(
    "says why a conversion failed (%s), keeps focus, and drops the reason on the next try",
    async (code, line) => {
      const user = userEvent.setup();
      doubles.hostRequest.mockResolvedValue(refuse(code));
      openSection(owner);
      await confirmConversion(user);
      expect(screen.getByRole("status")).toHaveTextContent(line);
      const trigger = screen.getByRole("button", { name: "Convert to shared…" });
      expect(trigger).toHaveAttribute("aria-disabled", "false");
      expect(trigger).toHaveFocus();
      const section = screen.getByRole("region", { name: "Sharing" });
      expect(section).toHaveTextContent(line);
      await user.click(trigger);
      expect(section).not.toHaveTextContent(line);
    },
  );

  it("a conversion the host's own dialog cancelled leaves the space private, with no error", async () => {
    const user = userEvent.setup();
    doubles.hostRequest.mockResolvedValue(refuse("cancelled"));
    openSection(owner);
    await confirmConversion(user);
    const trigger = screen.getByRole("button", { name: "Convert to shared…" });
    expect(trigger).toHaveFocus();
    expect(trigger).toHaveAttribute("aria-disabled", "false");
    expect(screen.queryByText(COPY.convertFailed)).not.toBeInTheDocument();
  });

  it("a conversion keeps running, and is announced, while another section is open", async () => {
    const user = userEvent.setup();
    const result = pending<ReturnType<typeof answer>>();
    doubles.hostRequest.mockReturnValue(result.promise);
    openSection(owner);
    await confirmConversion(user);
    await show(owner, "apps");
    await show(owner, "sharing");
    const trigger = screen.getByRole("button", { name: "Converting…" });
    await user.click(trigger);
    expect(screen.queryByRole("group")).not.toBeInTheDocument();
    await show(owner, "apps");
    await act(async () => result.resolve(answer({ ok: true })));
    expect(screen.getByRole("status")).toHaveTextContent(COPY.converted);
    await show(owner, "sharing");
    expect(screen.getByRole("region", { name: "Sharing" })).toHaveTextContent(COPY.converted);
    expect(doubles.hostRequest).toHaveBeenCalledOnce();
  });

  it("a conversion belongs to its space: another private space stays private and hears nothing of it", async () => {
    const user = userEvent.setup();
    const result = pending<ReturnType<typeof answer>>();
    doubles.hostRequest.mockReturnValue(result.promise);
    openSection(owner);
    await confirmConversion(user);
    await show({ ...owner, id: "s2", name: "Diary" });
    expect(screen.getByRole("button", { name: "Convert to shared…" })).toHaveAttribute("aria-disabled", "false");
    await act(async () => result.resolve(answer({ ok: true })));
    expect(screen.getByRole("status")).not.toHaveTextContent(COPY.converted);
    expect(screen.getByText(COPY.privateSpace)).toBeInTheDocument();
    await show(owner);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Sharing" })).toHaveTextContent(COPY.converted);
  });

  it("a confirmation left open for one space is not open for the next", async () => {
    openSection(owner);
    await userEvent.click(screen.getByRole("button", { name: "Convert to shared…" }));
    await show({ ...owner, id: "s2", name: "Diary" });
    expect(screen.queryByRole("group")).not.toBeInTheDocument();
  });
});

describe("SettingsSection — Apps", () => {
  it("filters the rows and keeps a pending slot until Revoke settles, then removes it and announces", async () => {
    const user = userEvent.setup();
    const result = pending<void>();
    doubles.revokeGrant.mockReturnValue(result.promise);
    openSection(owner, "apps");
    expect(screen.getByRole("heading", { name: "Apps that hold this space." })).toBeInTheDocument();
    const [row, otherRow] = await screen.findAllByRole("listitem");
    expect(row).toHaveTextContent("acme/notes may read · drafts/");
    expect(otherRow).toHaveTextContent("acme/edit may change");
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    await user.click(within(row).getByRole("button", { name: /^Revoke/ }));
    expect(doubles.revokeGrant).toHaveBeenCalledExactlyOnceWith("github__acme__notes", "s1");
    expect(screen.getAllByRole("listitem")).toEqual([row, otherRow]);
    expect(row).toHaveAttribute("aria-busy", "true");
    const button = within(row).getByRole("button", { name: "Revoking… acme/notes may read · drafts/" });
    expect(button).toHaveFocus();
    await user.click(button);
    expect(doubles.revokeGrant).toHaveBeenCalledOnce();
    doubles.listGrants.mockResolvedValue(grants.slice(1));
    await act(async () => result.resolve());
    expect(screen.getAllByRole("listitem")).toEqual([otherRow]);
    expect(within(otherRow).getByRole("button", { name: "Revoke acme/edit may change" })).toHaveFocus();
    expect(screen.getByRole("status")).toHaveTextContent("Revoked access for acme/notes.");
  });

  it.each([
    ["forbidden", "Couldn’t revoke access for acme/notes. Not allowed."],
    ["auth-required", "Couldn’t revoke access for acme/notes. Sign in and try again."],
    ["not-found", "Couldn’t revoke access for acme/notes."],
  ])("restores a failed revoke in its place with the reason, in words (%s)", async (code, line) => {
    const result = pending<void>();
    doubles.revokeGrant.mockReturnValue(result.promise);
    openSection(owner, "apps");
    const [row] = await screen.findAllByRole("listitem");
    await userEvent.click(within(row).getByRole("button", { name: /^Revoke/ }));
    await act(async () => result.reject(refusal(code)));
    expect(screen.getAllByRole("listitem")[0]).toBe(row);
    expect(row).not.toHaveAttribute("aria-busy");
    expect(row).toHaveTextContent("acme/notes may read");
    expect(within(row).getByText(line)).toBeInTheDocument();
    expect(within(row).getByRole("button", { name: /^Revoke/ })).toHaveFocus();
    expect(screen.getByRole("status").textContent).toBe(line);
  });

  it("drops the grants the host took back with the revoked app, and lands on the heading when none is left", async () => {
    openSection(owner, "apps");
    const [row] = await screen.findAllByRole("listitem");
    // acme/notes had passed its access on to acme/edit.
    doubles.listGrants.mockResolvedValue([grants[2]]);
    await userEvent.click(within(row).getByRole("button", { name: /^Revoke/ }));
    expect(await screen.findByText(COPY.appsEmpty)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: COPY.appsHeading })).toHaveFocus();
  });

  it("shows an app again if a later list still has it", async () => {
    openSection(owner, "apps");
    const [row] = await screen.findAllByRole("listitem");
    const later = pending<GrantRecord[]>();
    doubles.listGrants.mockReturnValue(later.promise);
    await userEvent.click(within(row).getByRole("button", { name: /^Revoke/ }));
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    await act(async () => later.resolve(grants));
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
  });

  it("does not take focus from a reader who has moved on", async () => {
    const user = userEvent.setup();
    const result = pending<void>();
    doubles.revokeGrant.mockReturnValue(result.promise);
    openSection(owner, "apps");
    const [row, otherRow] = await screen.findAllByRole("listitem");
    await user.click(within(row).getByRole("button", { name: /^Revoke/ }));
    await user.click(screen.getByRole("heading", { name: COPY.appsHeading }));
    await act(async () => result.resolve());
    expect(row).not.toBeInTheDocument();
    expect(within(otherRow).getByRole("button")).not.toHaveFocus();
  });

  it("a revoke keeps running, and is announced, while another section is open", async () => {
    const result = pending<void>();
    doubles.revokeGrant.mockReturnValue(result.promise);
    openSection(owner, "apps");
    const [row] = await screen.findAllByRole("listitem");
    await userEvent.click(within(row).getByRole("button", { name: /^Revoke/ }));
    const at = (section: string) => push({ mode: { route: { spaceId: "s1", activity: "settings", section }, space: owner } });
    await at("sharing");
    await at("apps");
    expect((await screen.findAllByRole("listitem"))[0]).toHaveTextContent("Revoking…");
    await at("sharing");
    await act(async () => result.resolve());
    expect(screen.getByRole("status")).toHaveTextContent("Revoked access for acme/notes.");
  });

  it("shows every rule of a grant in its one row, with one Revoke", async () => {
    // `subtree` and `mode` are the host's copy of the first rule.
    const rules = [{ subtree: "/a", mode: "ro" }, { subtree: "/b", mode: "rw" }];
    const whole = [{ subtree: "/", mode: "ro" }];
    doubles.listGrants.mockResolvedValue([
      { ...grants[0], subtree: "/a", rules } as GrantRecord,
      { ...grants[1], subtree: "/", mode: "ro", rules: whole } as GrantRecord,
    ]);
    openSection(owner, "apps");
    const [row, otherRow] = await screen.findAllByRole("listitem");
    expect(within(row).getAllByText(/^acme\/notes may/).map((line) => line.textContent)).toEqual([
      "acme/notes may read · /a",
      "acme/notes may change · /b",
    ]);
    expect(within(row).getByRole("button")).toHaveAccessibleName(
      "Revoke acme/notes may read · /a acme/notes may change · /b",
    );
    expect(within(otherRow).getByRole("button")).toHaveAccessibleName("Revoke acme/edit may read");
  });

  it("settles all rows for the revoked app in this space but keeps other apps", async () => {
    doubles.listGrants.mockResolvedValue([...grants, { ...grants[0], subtree: "archive/" }]);
    openSection(owner, "apps");
    const [row] = await screen.findAllByRole("listitem");
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    doubles.listGrants.mockResolvedValue([grants[1]]);
    await userEvent.click(within(row).getByRole("button", { name: /^Revoke/ }));
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    expect(screen.getByRole("listitem")).toHaveTextContent("acme/edit may change");
  });

  it.each(["reader", "writer"] as const)("shows the grants to a %s without Revoke", async (role) => {
    openSection({ ...reader, role }, "apps");
    expect(await screen.findAllByRole("listitem")).toHaveLength(2);
    expect(screen.queryByRole("button", { name: /^Revoke/ })).not.toBeInTheDocument();
  });

  it("reports a listGrants rejection instead of an empty list", async () => {
    doubles.listGrants.mockRejectedValue(refusal("forbidden"));
    openSection(owner, "apps");
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load the apps that hold this space.");
    expect(screen.queryByText("No apps hold this space.")).not.toBeInTheDocument();
  });

  it.each([
    ["list", (late: ReturnType<typeof pending<GrantRecord[]>>) => late.resolve(grants)],
    ["failure", (late: ReturnType<typeof pending<GrantRecord[]>>) => late.reject(refusal("unavailable"))],
  ])("after two quick revokes, a late %s from the first reload does not replace the second", async (_, settle) => {
    openSection(owner, "apps");
    const [row, otherRow] = await screen.findAllByRole("listitem");
    const firstRevoke = pending<void>();
    const secondRevoke = pending<void>();
    doubles.revokeGrant.mockReturnValueOnce(firstRevoke.promise).mockReturnValueOnce(secondRevoke.promise);
    await userEvent.click(within(row).getByRole("button", { name: /^Revoke/ }));
    await userEvent.click(within(otherRow).getByRole("button", { name: /^Revoke/ }));
    const firstReload = pending<GrantRecord[]>();
    // The second reload finds one grant the first list never had.
    const added: GrantRecord = { ...grants[0], appKey: "github__acme__late" };
    doubles.listGrants.mockReturnValueOnce(firstReload.promise).mockResolvedValueOnce([added]);
    await act(async () => firstRevoke.resolve());
    await act(async () => secondRevoke.resolve());
    expect(screen.getByRole("listitem")).toHaveTextContent("acme/late may read");
    await act(async () => settle(firstReload));
    expect(screen.getByRole("listitem")).toHaveTextContent("acme/late may read");
  });

  it("discards a late grant list after switching spaces", async () => {
    const first = pending<GrantRecord[]>();
    doubles.listGrants.mockReturnValueOnce(first.promise);
    openSection(owner, "apps");
    await push({ mode: {
      route: { spaceId: "s2", activity: "settings", section: "apps" },
      space: { ...owner, id: "s2" },
    } });
    expect(await screen.findByText("other/space may change")).toBeInTheDocument();
    await act(async () => first.resolve(grants));
    expect(screen.queryByText(/acme\/notes/)).not.toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
  });
});
