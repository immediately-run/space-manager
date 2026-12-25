import { useCallback, useState } from "react";

export function useAnnounce() {
  const [announcement, setAnnouncement] = useState({ message: "", sequence: 0 });
  // Both keep their identity, so that an effect that announces does not run again for it.
  const announce = useCallback((message: string) => setAnnouncement((prev) => ({ message, sequence: prev.sequence + 1 })), []);
  /** Clears the line if it still says this: what it said is no longer so. */
  const retract = useCallback((message: string) => setAnnouncement((prev) => (prev.message === message ? { ...prev, message: "" } : prev)), []);
  return { announcement, announce, retract };
}
