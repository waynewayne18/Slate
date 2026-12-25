import { useSettings } from "../../app/settings.tsx";
import { Choice, Notice, Page } from "../../ui/index.tsx";
import { YourAi } from "./your-ai.tsx";
import "./settings.css";

/** Everything a student can choose. Each choice is saved as soon as it is made. */
export function Settings() {
  const { settings, change, error } = useSettings();
  return <Page title="Settings" wide>
    {error && <Notice role="alert">{error}</Notice>}
    <div className="settings">
      <YourAi />
      <section className="settings-choices" aria-label="Look and habits">
        <Choice legend="Appearance" value={settings.theme} onChange={(theme) => change({ theme })} options={[{ value: "dark", label: "Dark" }, { value: "light", label: "Light" }]} />
        <Choice legend="Show marks" value={settings.showMarks} onChange={(showMarks) => change({ showMarks })} options={[{ value: "immediately", label: "Straight away" }, { value: "at-end", label: "At the end" }]} />
        <Choice legend="Sidebar" value={settings.sidebarLocked ? "stay" : "hide"} onChange={(sidebar) => change({ sidebarLocked: sidebar === "stay" })} options={[{ value: "hide", label: "Hide until needed" }, { value: "stay", label: "Always show" }]} />
      </section>
    </div>
  </Page>;
}
