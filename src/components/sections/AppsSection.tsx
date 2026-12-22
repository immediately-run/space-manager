import { useEffect, useState } from "react";
import { listGrants, revokeGrant, type GrantRecord, type SpacesModeSpace } from "@immediately-run/sdk";
import { useAnnounce } from "../../lib/announce";
import { decodeApp } from "../../lib/display";
import { grantsForSpace, grantRowLabel } from "../../lib/settings";
import LiveRegion from "../LiveRegion";

type GrantRow = { id: number; grant: GrantRecord; pending?: boolean; error?: string };
type GrantList = { status: "loading" | "failed" } | { status: "ready"; rows: GrantRow[] };

export default function AppsSection({ space }: { space: SpacesModeSpace }) {
  const [list, setList] = useState<GrantList>({ status: "loading" });
  const { announcement, announce } = useAnnounce();

  useEffect(() => {
    let current = true;
    listGrants().then(
      (grants) => {
        if (current) setList({ status: "ready", rows: grantsForSpace(grants, space.id).map((grant, id) => ({ id, grant })) });
      },
      () => {
        if (current) setList({ status: "failed" });
      },
    );
    return () => { current = false; };
  }, [space.id]);

  const revoke = async (grant: GrantRecord) => {
    // The host revokes the app's grants for this space together, even if the audit
    // contains multiple records for that app (e.g. grants under different principals).
    const updateRows = (patch: Pick<GrantRow, "pending" | "error"> | null) => setList((prev) => prev.status !== "ready" ? prev : {
      status: "ready",
      rows: prev.rows.flatMap((row) => row.grant.appKey !== grant.appKey ? [row] : patch ? [{ ...row, ...patch }] : []),
    });
    updateRows({ pending: true, error: undefined });
    try {
      await revokeGrant(grant.appKey, grant.spaceId);
      updateRows(null);
      announce(`Revoked access for ${decodeApp(grant.appKey)}.`);
    } catch (e) {
      const reason = e instanceof Error && e.message ? ` ${e.message}` : "";
      const error = `Could not revoke access for ${decodeApp(grant.appKey)}.${reason}`;
      updateRows({ pending: false, error });
      announce(error);
    }
  };

  return (
    <section className="space-settings" aria-label="Apps">
      <span className="tag">/APPS</span>
      <h2>Apps that hold this space.</h2>
      {list.status === "loading" && <p>Loading apps…</p>}
      {list.status === "failed" && <p role="alert">Could not load the apps that hold this space.</p>}
      {list.status === "ready" && (list.rows.length === 0 ? <p>No apps hold this space.</p> : (
        <ul className="settings-grants">
          {list.rows.map(({ id, grant, pending, error }) => (
            <li key={id} aria-busy={pending || undefined}>
              <div className="settings-grant">
                {pending ? <span>Revoking…</span> : (
                  <>
                    <span>{grantRowLabel(grant)}{grant.subtree && <> · <code>{grant.subtree}</code></>}</span>
                    {space.role === "owner" && (
                      <button type="button" className="btn-ghost" onClick={() => void revoke(grant)}>Revoke</button>
                    )}
                  </>
                )}
              </div>
              {error && <p className="settings-error">{error}</p>}
            </li>
          ))}
        </ul>
      ))}
      <div className="settings-announcement"><LiveRegion {...announcement} /></div>
    </section>
  );
}
