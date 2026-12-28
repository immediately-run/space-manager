import { useCallback, useEffect, useRef, useState } from "react";

// `stale`: the last reload failed, and `rows` are the ones from before it.
type List<T> = { status: "loading" | "failed" } | { status: "ready"; rows: T[]; stale?: boolean };

// The caller keys its region by spaceId, so neither loads nor writes can land in a
// different space's view. `refreshOn` reloads behind the rows already shown.
export function usePeopleList<T>(load: (id: string) => Promise<T[]>, spaceId: string, refreshOn?: string) {
  const [list, setList] = useState<List<T>>({ status: "loading" });
  const latest = useRef(0);
  const reload = useCallback(async () => {
    const request = ++latest.current;
    try {
      const rows = await load(spaceId);
      if (request === latest.current) setList({ status: "ready", rows });
      return rows;
    } catch (e) {
      if (request === latest.current) {
        setList((prev) => prev.status === "ready" ? { ...prev, stale: true } : { status: "failed" });
      }
      throw e;
    }
  }, [load, spaceId]);
  // A write's own result. A reload already under way may predate the write, so it is dropped.
  const settle = useCallback((change: (rows: T[]) => T[]) => {
    latest.current++;
    setList((prev) => prev.status === "ready" ? { ...prev, rows: change(prev.rows) } : prev);
  }, []);
  useEffect(() => {
    reload().catch(() => { /* the list's status carries the failure */ });
  }, [reload, refreshOn]);
  return { list, reload, settle };
}
