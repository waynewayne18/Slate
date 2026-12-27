import { Colors, TUTOR } from "@snow/shared";
import { AWAY_MS } from "../../app/clock/clock.ts";
import { capital, colorNames } from "../../app/color-names.ts";
import { useSettings } from "../../app/settings.tsx";
import { Choice, Creature, Notice, Page } from "../../ui/index.tsx";
import { Improving } from "./improving.tsx";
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
        <Choice legend="Question list on the right" value={settings.listLocked ? "stay" : "hide"} onChange={(list) => change({ listLocked: list === "stay" })} options={[{ value: "hide", label: "Hide until needed" }, { value: "stay", label: "Always show" }]} />
        <Choice legend="Token warning for new material" value={settings.tokenWarning ? "on" : "off"} onChange={(warning) => change({ tokenWarning: warning === "on" })} options={[{ value: "on", label: "On" }, { value: "off", label: "Off" }]} />
        <div className="stack">
          <Choice legend="Stopwatch" value={settings.stopWhenAway ? "stop" : "run"} onChange={(away) => change({ stopWhenAway: away === "stop" })} options={[{ value: "stop", label: "Pause when I'm away" }, { value: "run", label: "Keep going" }]} />
          <p className="soft small">You count as away after {AWAY_MS / 60_000} minutes without moving the mouse or pressing a key in Snow Study.</p>
        </div>
        <Choice legend="Sound when a timer ends" value={settings.timerSound ? "on" : "off"} onChange={(sound) => change({ timerSound: sound === "on" })} options={[{ value: "on", label: "On" }, { value: "off", label: "Off" }]} />
        <Improving />
        <Updates />
      </section>
    </div>
  </Page>;
}
