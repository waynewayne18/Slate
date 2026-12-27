import { useRef, useState } from "react";
import { aboutCredits, aboutWords, tokensFrom } from "../../app/token-words.ts";
import { useSettings } from "../../app/settings.tsx";
import { useAi } from "../../app/use-ai.ts";
import { Button, Dialog } from "../../ui/index.tsx";

/** Says how long the new material is before the AI reads it, because longer material uses more tokens. `onAnswer` gets whether to go on. */
export function TokenWarning({ characters, onAnswer }: { characters: number; onAnswer: (go: boolean) => void }) {
  const { ai } = useAi(), { change } = useSettings(), [quiet, setQuiet] = useState(false), go = useRef(false);
  const credits = ai?.credits;
  return <Dialog title={credits ? "Longer files use more credits" : "Longer files use more tokens"} focusTitle onClose={() => { if (quiet) change({ tokenWarning: false }); onAnswer(go.current); }}>{(close) => <>
    {credits
      ? <p>What you added is {aboutWords(characters)}. Turning it into notes, flashcards and questions takes {aboutCredits(characters, credits)} and you have {Math.floor(credits.left).toLocaleString("en-GB")}. It stops when they run out and carries on once you have more.</p>
      : <p>What you added is {aboutWords(characters)}. Your AI reads it again for each part of the notes, flashcards and questions and those tokens {tokensFrom(ai)}.</p>}
    <p className="soft small">To use fewer, add one chapter at a time or leave out pages you don't need. Your material is saved either way and you can prepare it later.</p>
    <label className="tick-line"><input type="checkbox" checked={quiet} onChange={(e) => setQuiet(e.target.checked)} />Don't show this again</label>
    <div className="row"><Button look="primary" onClick={() => { go.current = true; close(); }}>Prepare it</Button><Button onClick={close}>Not now</Button></div>
  </>}</Dialog>;
}
