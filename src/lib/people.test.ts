import { describe, expect, it } from "vitest";
import type { Invite, Member } from "@immediately-run/sdk";
import { members, sam } from "../test/peopleFixtures";
import { inviteErrorCopy, isLastOwner, memberRows } from "./people";

const producerMembers: Member[] = members;
const producerInvites: Invite[] = [sam];

describe("People rows", () => {
  it("locks only the sole owner", () => {
    expect(isLastOwner(producerMembers[0], producerMembers)).toBe(true);
    expect(isLastOwner(producerMembers[1], producerMembers)).toBe(false);
    expect(isLastOwner(producerMembers[0], [producerMembers[0], { ...producerMembers[1], role: "owner" }])).toBe(false);
  });

  it("marks you and keeps pending invites separate without duplicates", () => {
    const rows = memberRows(producerMembers, [...producerInvites, sam, { ...sam, uid: "u-jack" }], "u-bill");
    expect(rows.members.map(({ uid, self }) => [uid, self])).toEqual([["u-bill", true], ["u-jack", false]]);
    expect(rows.pending).toEqual(producerInvites);
  });

  it.each([
    ["not-found", "No user “@sam”."],
    ["quota-exceeded", "Too many pending invites."],
    ["forbidden", "Not allowed."],
  ])("maps %s invite refusals", (code, message) => {
    expect(inviteErrorCopy(code, "sam")).toBe(message);
  });
});
