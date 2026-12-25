import { Link } from "../../app/router.tsx";
import { useTitle } from "../../app/use-title.ts";
import { Icon } from "../../ui/index.tsx";
import { TopBar } from "../home/top-bar.tsx";
import { Settings } from "./settings.tsx";

/** Settings as Home opens it. Inside a topic, `Settings` stands beside the sidebar instead. */
export function SettingsScreen() {
  useTitle("Settings");
  return <><TopBar><Link className="btn quiet" to={{ screen: "home" }}><Icon name="topics" />All topics</Link></TopBar><main tabIndex={-1}><Settings /></main></>;
}
