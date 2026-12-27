import { AWAY_MS } from "../../app/clock/clock.ts";
import { useSettings } from "../../app/settings.tsx";
import { Choice, Notice, Page, Switch } from "../../ui/index.tsx";
import { Improving } from "./improving.tsx";
import { Look } from "./look.tsx";
import { Updates } from "./updates.tsx";
import "./settings.css";

/** Everything a student can choose. Each choice is saved as soon as it is made. */
export function Settings() {
  const { settings, change, error } = useSettings();
  return <Page title="Settings" wide>
    {error && <Notice role="alert">{error}</Notice>}
    <div className="settings">
      <div className="settings-column">
        <section><h2>Your agent</h2><Improving /></section>
        <section>
          <h2>Studying</h2>
          <Choice legend="Show marks" value={settings.showMarks} onChange={(showMarks) => change({ showMarks })} options={[{ value: "immediately", label: "Straight away" }, { value: "at-end", label: "At the end" }]} />
          <Switch label="Pause the stopwatch when I'm away" about={`After ${AWAY_MS / 60_000} minutes without moving the mouse or pressing a key in Snow Study.`} value={settings.stopWhenAway} onChange={(stopWhenAway) => change({ stopWhenAway })} />
          <Switch label="Play a sound when a timer ends" value={settings.timerSound} onChange={(timerSound) => change({ timerSound })} />
          <Switch label="Warn me about tokens" about="Says how long new material is before your AI reads it." value={settings.tokenWarning} onChange={(tokenWarning) => change({ tokenWarning })} />
        </section>
      </div>
      <div className="settings-column">
        <section>
          <h2>Look</h2>
          <Look />
        </section>
        <Updates />
      </div>
    </div>
  </Page>;
}
