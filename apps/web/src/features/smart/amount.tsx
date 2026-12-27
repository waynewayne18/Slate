import { useState } from "react";
import type { Amount } from "@slate/shared";
import { useSettings } from "../../app/settings.tsx";
import { Choice } from "../../ui/index.tsx";

const PRESETS = [10, 20, 40];

/** How many questions a session will have: a few usual numbers, all of them, or the student's own. It is remembered for every topic. */
export function HowMany({ total }: { /** How many the topic has. */ total: number }) {
  const { settings: { smartQuestions }, change } = useSettings();
  const presets = PRESETS.filter((n) => n < total), chosen: Amount = smartQuestions === "all" || smartQuestions >= total ? "all" : smartQuestions;
  const [own, setOwn] = useState(chosen === "all" || presets.includes(chosen) ? "" : String(chosen));
  const choose = (amount: Amount) => { setOwn(""); change({ smartQuestions: amount }); };
  const write = (text: string) => {
    setOwn(text);
    const n = Number(text);
    if (Number.isInteger(n) && n > 0) change({ smartQuestions: Math.min(n, total) });
  };
  return <div className="smart-amount">
    <Choice<Amount> legend="How many questions" options={[...presets.map((value) => ({ value, label: String(value) })), { value: "all", label: `All ${total}` }]} value={chosen} onChange={choose} />
    <label className="labelled smart-own">Or your own number<input className="field" type="number" inputMode="numeric" min={1} max={total} value={own} onChange={(e) => write(e.target.value)} /></label>
  </div>;
}

/** The number a new session will really have. */
export const asked = (amount: Amount, total: number) => (amount === "all" ? total : Math.min(amount, total));
