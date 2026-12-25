import { useSpacesMode } from "@immediately-run/sdk";
import LiveRegion from "../components/LiveRegion";
import AppsSection from "../components/sections/AppsSection";
import DangerSection from "../components/sections/DangerSection";
import GeneralSection from "../components/sections/GeneralSection";
import SharingSection from "../components/sections/SharingSection";
import { useSettingsWork } from "../hooks/useSettingsWork";
import { useAnnounce } from "../lib/announce";
import { resolveSection, visibleSections } from "../lib/settings";
import "./Settings.css";

const views = { general: GeneralSection, sharing: SharingSection, apps: AppsSection, danger: DangerSection };

export default function SettingsSection() {
  const mode = useSpacesMode();
  const { announcement, announce } = useAnnounce();
  const work = useSettingsWork(mode?.space, announce);
  if (!mode?.space) return null;

  const { route } = mode;
  const space = { ...mode.space, name: work.name };
  const section = resolveSection(route.section, visibleSections(space));
  if (!section) return null;
  const View = views[section.id];
  return (
    <>
      <View key={space.id} space={space} work={work} />
      <div className="settings-announcement"><LiveRegion {...announcement} /></div>
    </>
  );
}
