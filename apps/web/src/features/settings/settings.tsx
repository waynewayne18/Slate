import { Colors, TUTOR } from "@snow/shared";
import { AWAY_MS } from "../../app/clock/clock.ts";
import { capital, colorNames } from "../../app/color-names.ts";
import { useSettings } from "../../app/settings.tsx";
import { Choice, Creature, Notice, Page, Switch } from "../../ui/index.tsx";
import { Improving } from "./improving.tsx";
import { Updates } from "./updates.tsx";
import { YourAi } from "./your-ai.tsx";
import "./settings.css";

const pairs = Colors.options.map((value) => {
  const { learned, ahead } = colorNames(value);
  return { value, name: `${capital(learned)} and ${ahead}` };
});

/** Everything a student can choose. Each choice is saved as soon as it is made. */
export function Settings() {
  const { settings, change, error } = useSettings();
  return <Page title="Settings" wide>
    {error && <Notice role="alert">{error}</Notice>}
    <div className="settings">
      <div className="settings-column">
        <YourAi />
        <section><h2>Your agent</h2><Improving /></section>
      </div>
      <div className="settings-column">
        <section>
          <h2>Look</h2>
          <Choice legend="Appearance" value={settings.theme} onChange={(theme) => change({ theme })} options={[{ value: "dark", label: "Dark" }, { value: "light", label: "Light" }]} />
          <ColorPairs value={settings.colors} onChange={(colors) => change({ colors })} />
        </section>
        <section>
          <h2>Studying</h2>
          <Choice legend="Show marks" value={settings.showMarks} onChange={(showMarks) => change({ showMarks })} options={[{ value: "immediately", label: "Straight away" }, { value: "at-end", label: "At the end" }]} />
          <Switch label="Pause the stopwatch when I'm away" about={`After ${AWAY_MS / 60_000} minutes without moving the mouse or pressing a key in Snow Study.`} value={settings.stopWhenAway} onChange={(stopWhenAway) => change({ stopWhenAway })} />
          <Switch label="Play a sound when a timer ends" value={settings.timerSound} onChange={(timerSound) => change({ timerSound })} />
          <Switch label="Warn me about tokens" about="Says how long new material is before your AI reads it." value={settings.tokenWarning} onChange={(tokenWarning) => change({ tokenWarning })} />
        </section>
        <Updates />
      </div>
    </div>
  </Page>;
}

/** Every pair as its colours alone. The name of the chosen one stands above them. */
const ColorPairs = ({ value, onChange }: { value: Colors; onChange: (value: Colors) => void }) => <fieldset className="choice color-pairs">
  <legend>Colours <span className="soft">{pairs.find((pair) => pair.value === value)?.name}</span></legend>
  {pairs.map((pair) => <label key={pair.value} title={pair.name}><input type="radio" name="Colours" checked={pair.value === value} onChange={() => onChange(pair.value)} /><span data-colors={pair.value}><Creature name={TUTOR} fill={0.5} size={32} /></span><span className="sr">{pair.name}</span></label>)}
</fieldset>;
