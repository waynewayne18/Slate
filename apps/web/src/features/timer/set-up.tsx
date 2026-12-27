import type { FormEvent } from "react";
import type { StudyTime, Topic } from "@slate/shared";
import { useClock } from "../../app/clock/provider.tsx";
import { useStored } from "../../app/use-kept.ts";
import { Button, Choice } from "../../ui/index.tsx";
import { Face } from "./face.tsx";

const PRESETS = [15, 30, 45, 60, 90, 120].map((minutes) => ({ value: minutes, label: `${minutes} min` })), MOST = 720;
const KINDS = [{ value: "timer", label: "Timer" }, { value: "stopwatch", label: "Stopwatch" }] as const;

/** Before a start: which of the two, and for how long. It opens as it was last time. */
export function SetUp({ topic }: { topic: Topic }) {
  const { start } = useClock();
  const [kind, setKind] = useStored<StudyTime["kind"]>("timer/kind", "timer"), [typed, setTyped] = useStored("timer/minutes", "30");
  const minutes = Number(typed), timer = kind === "timer", fits = minutes >= 1 && minutes <= MOST;
  const submit = (e: FormEvent) => { e.preventDefault(); start(kind, topic, timer ? minutes : undefined); };
  return <Face clock={timer ? { length: fits ? minutes * 60_000 : 0 } : {}}>
    <form className="timer-form" onSubmit={submit}>
      <Choice legend="Timer or stopwatch" value={kind} onChange={setKind} options={KINDS} />
      {timer && <>
        <Choice legend="For how long" value={minutes} onChange={(value) => setTyped(String(value))} options={PRESETS} />
        <label className="timer-own"><span>Or your own, in minutes</span><input className="field" type="number" inputMode="numeric" required min={1} max={MOST} step={1} value={typed} onChange={(e) => setTyped(e.target.value)} /></label>
      </>}
      <div><Button type="submit" look="primary" icon="play">{timer ? "Start the timer" : "Start the stopwatch"}</Button></div>
    </form>
  </Face>;
}
