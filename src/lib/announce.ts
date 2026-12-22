import { useState } from "react";

export function useAnnounce() {
  const [announcement, setAnnouncement] = useState({ message: "", sequence: 0 });
  const announce = (message: string) => setAnnouncement((prev) => ({ message, sequence: prev.sequence + 1 }));
  return { announcement, announce };
}
