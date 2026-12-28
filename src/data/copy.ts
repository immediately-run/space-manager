// Every user-facing string this app's regions render, in one place. The
// sentences come from the Spaces brief's copy section; a component imports them and
// never spells them again.

/** How long a deleted space can be brought back from the surface that deleted it. */
export const UNDO_WINDOW_MS = 60_000;

export const COPY = {
  cancel: "Cancel",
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

  // Leaving, deleting and undoing, in a row and in Settings › Danger.
  spaceActions: (name: string) => `Actions for ${name}`,
  removal: {
    leave: {
      label: "Leave",
      trigger: "Leave this space",
      busy: "Leaving…",
      question: "Leave this space? You will need a new invitation to return.",
    },
    delete: {
      label: "Delete",
      trigger: "Delete this space",
      busy: "Deleting…",
      question: `Delete this space? Members lose access now; you can undo for ${UNDO_WINDOW_MS / 1000} seconds.`,
    },
  },
  left: (name: string) => `You left ${name}.`,
  deleted: (name: string) => `${name} was deleted.`,
  undo: "Undo",
  restoring: "Restoring…",
  restored: (name: string) => `${name} is back.`,
  lifecycleFailed: {
    leave: "Couldn’t leave this space.",
    delete: "Couldn’t delete this space.",
    restore: "Couldn’t restore this space.",
    rename: "Couldn’t rename this space.",
  },
  ownerLockout: "A space must keep an owner.",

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

  // The narrow panel (panel.spaces).
  panelTitle: "Spaces",
  panelEmpty: "No spaces yet. Apps create them on demand.",
  panelSignIn: "Sign in to manage your spaces.",
  loading: "Loading…",

  // People.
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
  inviteFailed: "Couldn’t invite.",
  pendingInvites: "Pending invites",
  pendingFailed: "Couldn’t load pending invites.",
  invitedBy: (label: string) => `invited by ${label}`,
  revoked: "Invitation revoked.",
  revokeFailed: "Couldn’t revoke the invite.",
  memberActions: "Member actions",
  roleChanged: "Role changed.",
  roleFailed: "Couldn’t change role.",
  removeFromSpace: "Remove from space",
  removeQuestion: (label: string) => `Remove ${label} from this space?`,
  remove: "Remove",
  removed: "Member removed.",
  removeFailed: "Couldn’t remove.",

  // Settings.
  settingsEyebrow: "/SETTINGS",
  sectionFailed: "Couldn’t open this section.",
  general: "General",
  nameLabel: "Name",
  rename: "Rename",
  renaming: "Renaming…",
  renamed: (name: string) => `Renamed to ${name}.`,
  nameEmpty: "Enter a name.",
  nameTooLong: (max: number) => `Use at most ${max} characters.`,
  danger: "Danger",
  sharing: "Sharing",
  privateSpace: "Private. Only you have access.",
  convert: "Convert to shared…",
  // SPACES_UI_SPEC R-SPACES-1a, word for word.
  convertQuestion: (name: string) =>
    `Convert “${name}” to shared? This can’t be undone. Even if you remove everyone, apps will keep treating its contents as shared. Apps using this space may restart. To keep a private copy, create a new private space and copy the files you want.`,
  convertConfirm: "Convert to shared",
  converting: "Converting…",
  converted: "This space is shared.",
  convertForbidden: "Only the owner can convert this space.",
  convertFailed: "Couldn’t convert the space.",
  apps: "Apps",
  appsEyebrow: "/APPS",
  appsHeading: "Apps that hold this space.",
  appsLoading: "Loading apps…",
  appsFailed: "Could not load the apps that hold this space.",
  appsEmpty: "No apps hold this space.",
  appMay: (app: string, access: "read" | "change") => `${app} may ${access}`,
  revoke: "Revoke",
  revoking: "Revoking…",
  appRevoked: (app: string) => `Revoked access for ${app}.`,
  appRevokeFailed: (app: string) => `Couldn’t revoke access for ${app}.`,
  forbidden: "Not allowed.",
  signedOut: "Sign in and try again.",
} as const;
