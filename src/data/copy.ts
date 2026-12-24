// Every user-facing string the spaces mode's inventory renders, in one place. The
// sentences come from the Spaces brief's copy section; a component imports them and
// never spells them again.

export const COPY = {
  eyebrow: "/SPACES",
  heading: "Your spaces.",
  untitled: "Untitled space",

  // The inventory's states.
  empty: "You are not in any space yet. Create one, or wait for an invitation to reach your notifications.",
  listRefused: "This version cannot list your spaces.",
  listFailed: "Couldn’t load spaces.",
  openFailed: "Couldn’t open that space.",

  openNotificationsFailed: "Couldn’t open your notifications.",

  // The pointer line and the count line; lib/inventory.ts picks singular or plural.
  invitation: "invitation",
  invitations: "invitations",
  waitingInNotifications: "waiting in notifications →",
  space: "space",
  spaces: "spaces",

  // The main pane with nothing selected.
  pickASpace: "Pick a space to see its files.",

  // Row labels.
  open: "Open",
  personal: "personal",
  shared: "shared",
  creatingRow: "creating…",

  // The create door.
  create: "Create a space",
  creating: "Creating…",
  created: "Space created.",
  createFailed: "Couldn’t create a space.",
  createQuota: "Space limit reached.",
  kindGroup: "Space kind",
  kindPersonal: "Personal",
  kindShared: "Shared",
  sharedNote: "More than one person will be able to change it.",

  // The narrow panel and the full-tab page (panel.spaces, page.spaces).
  panelTitle: "Spaces",
  panelEmpty: "No spaces yet. Apps create them on demand.",
  panelSignIn: "Sign in to manage your spaces.",
  loading: "Loading…",

  peopleEyebrow: "/PEOPLE",
  peopleHeading: "People.",
  pickMember: "Pick someone to see their role.",
  membersFailed: "Couldn’t load members.",
  peopleEmpty: "No members to show.",
  openMemberFailed: "Couldn’t open that member.",
  you: "you",
  inviteByHandle: "Invite by handle",
  handle: "Handle",
  role: "Role",
  invite: "Invite",
  inviting: "Inviting…",
  invited: "Invitation sent.",
  noUser: (handle: string) => `No user “@${handle}”.`,
  alreadyMember: (handle: string) => `“@${handle}” is already a member.`,
  inviteQuota: "Too many pending invites.",
  forbidden: "Not allowed.",
  inviteFailed: "Couldn’t invite.",
  pendingInvites: "Pending invites",
  pendingFailed: "Couldn’t load pending invites.",
  invitedBy: (label: string) => `invited by ${label}`,
  revoke: "Revoke",
  revoking: "Revoking…",
  revoked: "Invitation revoked.",
  revokeFailed: "Couldn’t revoke the invite.",
  memberActions: "Member actions",
  ownerLockout: "A space must keep an owner.",
  roleChanged: "Role changed.",
  roleFailed: "Couldn’t change role.",
  removeFromSpace: "Remove from space",
  removeQuestion: (label: string) => `Remove ${label} from this space?`,
  remove: "Remove",
  removed: "Member removed.",
  removeFailed: "Couldn’t remove.",
  cancel: "Cancel",
  convert: "Convert to shared…",
  converting: "Converting…",
  converted: "This space is shared.",
  privateSpace: "Private. Only you have access.",
  confirmConversion: "Converting to shared cannot be undone. Apps and agents will treat this space more cautiously, because more than one person can change what is in it.",
  convertForbidden: "Only the owner can convert this space.",
  convertFailed: "Couldn’t convert the space.",
} as const;
