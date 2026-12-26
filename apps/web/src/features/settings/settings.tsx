import { Colors, TUTOR } from "@slate/shared";
import { capital, colorNames } from "../../app/color-names.ts";
import { useSettings } from "../../app/settings.tsx";
import { Choice, Creature, Notice, Page } from "../../ui/index.tsx";
import { Updates } from "./updates.tsx";
import { YourAi } from "./your-ai.tsx";
import "./settings.css";

const pairs = Colors.options.map((value) => {
  const { learned, ahead } = colorNames(value);
  return { value, label: `${capital(learned)} and ${ahead}`, picture: <span data-colors={value}><Creature name={TUTOR} fill={0.5} size={32} /></span> };
});

/** Everything a student can choose. Each choice is saved as soon as it is made. */
export function Settings() {
  const { settings, change, error } = useSettings();
  return <Page title="Settings" wide>
    {error && <Notice role="alert">{error}</Notice>}
    <div className="settings">
      <YourAi />
      <section className="settings-choices" aria-label="Look and habits">
        <Choice legend="Appearance" value={settings.theme} onChange={(theme) => change({ theme })} options={[{ value: "dark", label: "Dark" }, { value: "light", label: "Light" }]} />
        <Choice legend="Colours" value={settings.colors} onChange={(colors) => change({ colors })} options={pairs} />
        <Choice legend="Show marks" value={settings.showMarks} onChange={(showMarks) => change({ showMarks })} options={[{ value: "immediately", label: "Straight away" }, { value: "at-end", label: "At the end" }]} />
        <Choice legend="Sidebar" value={settings.sidebarLocked ? "stay" : "hide"} onChange={(sidebar) => change({ sidebarLocked: sidebar === "stay" })} options={[{ value: "hide", label: "Hide until needed" }, { value: "stay", label: "Always show" }]} />
        <Updates />
      </section>
    </div>
  </Page>;
}
