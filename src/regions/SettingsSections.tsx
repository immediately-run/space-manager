import { useId, useState, type KeyboardEvent } from "react";
import { navigateSpaces, useSpacesMode } from "@immediately-run/sdk";
import LiveRegion from "../components/LiveRegion";
import { COPY } from "../data/copy";
import { useAnnounce } from "../lib/announce";
import { nextActiveIndex } from "../lib/inventory";
import { resolveSection, visibleSections } from "../lib/settings";
import "./Settings.css";

export default function SettingsSections() {
  const mode = useSpacesMode();
  const baseId = useId();
  const [activeId, setActiveId] = useState<string>();
  const { announcement, announce } = useAnnounce();
  if (!mode?.space) return null;

  const { space, route } = mode;
  const sections = visibleSections(space);
  const selected = resolveSection(route.section, sections);
  const active = resolveSection(activeId ?? selected?.id, sections);
  const optionId = (id: string) => `${baseId}-${id}`;
  const open = (section: string) => {
    announce("");
    void navigateSpaces({ spaceId: space.id, activity: "settings", section }).catch(() => {
      announce(COPY.sectionFailed);
    });
  };
  const onKeyDown = (e: KeyboardEvent<HTMLUListElement>) => {
    if ((e.key === "Enter" || e.key === " ") && active) {
      e.preventDefault();
      open(active.id);
      return;
    }
    const next = nextActiveIndex(e.key, sections.findIndex(({ id }) => id === active?.id), sections.length);
    if (next === null) return;
    e.preventDefault();
    setActiveId(sections[next].id);
  };

  return (
    <section className="space-settings" aria-labelledby={`${baseId}-heading`}>
      <h2 className="tag" id={`${baseId}-heading`}>{COPY.settingsEyebrow}</h2>
      <ul className="settings-options" role="listbox" tabIndex={0} aria-labelledby={`${baseId}-heading`}
        aria-activedescendant={active && optionId(active.id)} onKeyDown={onKeyDown}
        onBlur={() => setActiveId(undefined)}>
        {sections.map(({ id, title }) => (
          <li key={id} id={optionId(id)} role="option" aria-selected={id === selected?.id}
            data-active={id === active?.id} onClick={(e) => {
              e.currentTarget.parentElement?.focus();
              setActiveId(id);
              open(id);
            }}>
            {title}
          </li>
        ))}
      </ul>
      <LiveRegion {...announcement} />
    </section>
  );
}
