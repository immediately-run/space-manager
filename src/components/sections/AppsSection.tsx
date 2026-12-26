import { useEffect, useId, useRef, useState } from "react";
import { listGrants, type GrantRecord, type SpacesModeSpace } from "@immediately-run/sdk";
import { COPY } from "../../data/copy";
import { useFocusFallback } from "../../hooks/useFocusFallback";
import type { SettingsWork } from "../../hooks/useSettingsWork";
import { grantRows, grantRuleLabel, grantRules, grantsForSpace } from "../../lib/settings";

type GrantList = { status: "loading" | "failed" } | { status: "ready"; grants: GrantRecord[]; loadedAt: number };

export default function AppsSection({ space, work }: { space: SpacesModeSpace; work: SettingsWork }) {
  const [list, setList] = useState<GrantList>({ status: "loading" });
  const { revision, revocations, revoke } = work;
  const baseId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const rowList = useRef<HTMLUListElement>(null);
  // A revoked row takes its button with it: go to the row now in its place, else the heading.
  const keepFocus = useFocusFallback((removed) => {
    const place = Number(removed.closest("li")?.dataset.place);
    return rowList.current?.children[place]?.querySelector("button") ?? heading.current;
  });

  // Loaded again after each committed revoke: the host also drops what that app passed on
  // to other apps, and only it knows which grants those were.
  useEffect(() => {
    let current = true;
    listGrants().then(
      (grants) => {
        if (current) setList({ status: "ready", grants: grantsForSpace(grants, space.id), loadedAt: revision });
      },
      () => {
        if (current) setList({ status: "failed" });
      },
    );
    return () => { current = false; };
  }, [space.id, revision]);

  const rows = list.status === "ready" ? grantRows(list.grants, revocations, list.loadedAt) : [];
  return (
    <section className="space-settings" aria-label={COPY.apps} {...keepFocus}>
      <span className="tag">{COPY.appsEyebrow}</span>
      <h2 ref={heading} tabIndex={-1}>{COPY.appsHeading}</h2>
      {list.status === "loading" && <p>{COPY.appsLoading}</p>}
      {list.status === "failed" && <p role="alert">{COPY.appsFailed}</p>}
      {list.status === "ready" && (rows.length === 0 ? <p>{COPY.appsEmpty}</p> : (
        <ul className="settings-grants" ref={rowList}>
          {rows.map(({ key, grant, revocation }, place) => {
            const pending = revocation?.status === "pending";
            const id = `${baseId}-${place}`;
            return (
              <li key={key} data-place={place} aria-busy={pending || undefined}>
                <div className="settings-grant">
                  <div id={`${id}-app`}>
                    {grantRules(grant).map((rule) => (
                      <div key={rule.subtree}>
                        {grantRuleLabel(grant.appKey, rule)}{rule.subtree !== "/" && <> · <code>{rule.subtree}</code></>}
                      </div>
                    ))}
                  </div>
                  {space.role === "owner" && (
                    <button type="button" className="btn-ghost" id={`${id}-revoke`} aria-labelledby={`${id}-revoke ${id}-app`}
                      aria-disabled={pending} onClick={() => { if (!pending) void revoke(grant.appKey, space.id); }}>
                      {pending ? COPY.revoking : COPY.revoke}
                    </button>
                  )}
                </div>
                {revocation?.status === "failed" && <p className="settings-error">{revocation.line}</p>}
              </li>
            );
          })}
        </ul>
      ))}
    </section>
  );
}
