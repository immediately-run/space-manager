// The edit-mode panel and notifications detail: browse spaces and respond to invitations.
import { COPY } from "../data/copy";
import { useSpaceList } from "../hooks/useSpaceList";
import { spaceName } from "../lib/display";
import { kindOf } from "../lib/inventory";
import InvitationsInbox from "../components/InvitationsInbox";
import "./PanelSpaces.css";

export default function PanelSpaces() {
  const list = useSpaceList();
  const { state } = list;

  return (
    <div className="sm">
      <header className="sm-hd">
        <span className="sm-title">{COPY.panelTitle}</span>
      </header>
      {state.status === "auth-required" && <div className="sm-msg">{COPY.panelSignIn}</div>}
      {(state.status === "failed" || state.status === "refused") && <div className="sm-msg">{COPY.listFailed}</div>}
      <InvitationsInbox onAccepted={list.reload} />
      {state.status === "loading" ? (
        <div className="sm-msg">{COPY.loading}</div>
      ) : state.status === "ready" && state.spaces.length === 0 ? (
        <div className="sm-msg">{COPY.panelEmpty}</div>
      ) : (
        <ul className="sm-list">
          {(state.status === "ready" ? state.spaces : []).map((s) => (
            <li key={s.spaceId} className="sm-row">
              <div className="sm-row-main">
                <span className="sm-name">{spaceName(s.name)}</span>
                {/* Only shared is marked: personal is the unmarked default. */}
                {kindOf(s) === "shared" && (
                  <span className="sm-kind" data-kind="shared">
                    {COPY.shared}
                  </span>
                )}
                <span className="sm-role" data-role={s.role}>
                  {s.role}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
