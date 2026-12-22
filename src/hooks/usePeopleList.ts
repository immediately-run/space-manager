import { useEffect, useState } from "react";

type List<T> = { status: "loading" | "failed" } | { status: "ready"; rows: T[] };

// The caller keys its region by spaceId, so neither loads nor writes can land in a
// different space's view. Changing only the member route keeps the list mounted.
export function usePeopleList<T>(load: (id: string) => Promise<T[]>, spaceId: string) {
  const [list, setList] = useState<List<T>>({ status: "loading" });
  useEffect(() => {
    let active = true;
    void load(spaceId).then(
      (rows) => { if (active) setList({ status: "ready", rows }); },
      () => { if (active) setList({ status: "failed" }); },
    );
    return () => { active = false; };
  }, [load, spaceId]);
  return [list, setList] as const;
}
