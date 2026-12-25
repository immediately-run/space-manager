import { useSpacesMode } from "@immediately-run/sdk";
import LiveRegion from "../components/LiveRegion";
import SharingSection from "../components/sections/SharingSection";
import AppsSection from "../components/sections/AppsSection";
import { useSettingsWork } from "../hooks/useSettingsWork";
import { useAnnounce } from "../lib/announce";
import { resolveSection, visibleSections } from "../lib/settings";
import "./Settings.css";

const views = { sharing: SharingSection, apps: AppsSection };

export default function SettingsSection() {
  const mode = useSpacesMode();
  const { announcement, announce } = useAnnounce();
  const work = useSettingsWork(mode?.space?.id, announce);
  if (!mode?.space) return null;

  const { space, route } = mode;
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
