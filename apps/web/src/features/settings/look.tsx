import { CALM, Colors, TUTOR } from "@snow/shared";
import { capital, colorNames } from "../../app/color-names.ts";
import { useSettings } from "../../app/settings.tsx";
import { Button, Choice, Creature, Dialog } from "../../ui/index.tsx";
import { PerrySays } from "../../ui/perry/index.tsx";
import "./look.css";

const pairs = Colors.options.map((value) => {
  const { learned, ahead } = colorNames(value);
  return { value, name: `${capital(learned)} and ${ahead}`, calm: (CALM as readonly Colors[]).includes(value) };
});

/** Dark or light, and the colours. The whole of Snow Study changes with each choice. */
export function Look() {
  const { settings, change } = useSettings();
  return <>
    <Choice legend="Appearance" value={settings.theme} onChange={(theme) => change({ theme })} options={[{ value: "dark", label: "Dark" }, { value: "light", label: "Light" }]} />
    <ColorPairs value={settings.colors} onChange={(colors) => change({ colors })} />
  </>;
}

/** Every pair as its colours alone. The name of the chosen one stands above them. */
const ColorPairs = ({ value, onChange }: { value: Colors; onChange: (value: Colors) => void }) => <fieldset className="choice color-pairs">
  <legend>Colours <span className="soft">{pairs.find((pair) => pair.value === value)?.name}</span></legend>
  {[false, true].map((calm) => <div key={String(calm)}>
    <p className="soft small">{calm ? "Calm and easy on the eyes" : "Bright"}</p>
    {pairs.filter((pair) => pair.calm === calm).map((pair) => <label key={pair.value} title={pair.name}><input type="radio" name="Colours" checked={pair.value === value} onChange={() => onChange(pair.value)} /><span data-colors={pair.value}><Creature name={TUTOR} fill={0.5} size={32} /></span><span className="sr">{pair.name}</span></label>)}
  </div>)}
</fieldset>;

const SEEN = "look";
/** Asks a new student how Snow Study should look. The page behind it stays in full view and changes along. */
export function FirstLook() {
  const { settings: { dismissed }, ready, change } = useSettings();
  if (!ready || dismissed.includes(SEEN)) return null;
  return <Dialog aside title="Pick your colours" onClose={() => change({ dismissed: [...dismissed, SEEN] })}>{(close) => <>
    <PerrySays mood="calm">Try a few on me. Your app changes behind this box as you pick.</PerrySays>
    <Look />
    <p className="soft small">You can change this in Settings at any time.</p>
    <Button look="primary" onClick={close}>Use these colours</Button>
  </>}</Dialog>;
}
