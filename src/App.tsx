// Root component: immediately.run renders the default export of this file.
// The space manager is one app bound at several regions; each region renders its own
// component, chosen here by the region the host reports.
import "./index.css";
import { useRegion } from "@immediately-run/sdk";
import { viewForRegion } from "./lib/regions";
import Inventory from "./regions/Inventory";
import Launcher from "./regions/Launcher";
import PanelSpaces from "./regions/PanelSpaces";
import People from "./regions/People";
import MemberPane from "./regions/Member";
import SettingsSection from "./regions/SettingsSection";
import SettingsSections from "./regions/SettingsSections";

function App() {
  switch (viewForRegion(useRegion())) {
    case "launcher":
      return <Launcher />;
    case "people":
      return <People />;
    case "member":
      return <MemberPane />;
    case "panel":
      return <PanelSpaces />;
    case "settingsSections":
      return <SettingsSections />;
    case "settingsSection":
      return <SettingsSection />;
    case "inventory":
      return <Inventory />;
  }
}

export default App;
