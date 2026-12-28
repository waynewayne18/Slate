import { useState } from "react";
import { SNOW_MD_MAX, type SnowMd } from "@snow/shared";
import { useApi } from "../../app/api-context.tsx";
import { useAction, useLoad } from "../../app/use-load.ts";
import { Await, Button, Page } from "../../ui/index.tsx";
import { ProblemNotice } from "../../ui/question/index.tsx";
import type { TabProps } from "../tabs.ts";
import { Customise } from "./customise.tsx";
import { NotAllowed } from "../rewriting/not-allowed.tsx";
import { Guidelines } from "./guidelines.tsx";
import { News } from "../rewriting/news.tsx";
import { ImproveButton, LearnedLines } from "./learned.tsx";
import { useSnowDraft } from "../../app/use-snow-draft.ts";
import { useRewrite } from "../rewriting/use-rewrite.ts";
import "./snow-md.css";

const number = new Intl.NumberFormat("en-GB");
const SUCH_AS = `For example:

# My course
Second-year computer science. The exam is two hours and every answer is written.

# Questions
Ask why and how more often than what. Put code in half of them.

# Notes
Short sentences and one worked example for each idea.

# Marking
Be strict about exact terms.`;

/** The student's own instructions for the AI. There is one for all topics, and it is here in each of them. */
export function SnowMdTab({ topic, reload }: TabProps) {
  const api = useApi(), rewrite = useRewrite(topic, reload), [asking, setAsking] = useState(false);
  const load = useLoad(() => api.snowMd(), "snow-md", rewrite.now ?? rewrite.ended);
  return <Page title="snow.md" wide actions={<ImproveButton />}>
    <p className="snow-md-hint">hint: give instructions for the AI to follow</p>
    <div className="snow-md-direct">
      <Button look="primary" icon="chat" disabled={Boolean(rewrite.now)} onClick={() => setAsking(true)}>Customise your agent directly</Button>
      <p className="soft small">hint: you can change how the agent behaves. For example regenerate the questions with more or less detail, turn every flashcard into one short fact or have Perry explain with everyday examples first.</p>
    </div>
    <LearnedLines onChanged={load.reload} />
    <News {...rewrite} />
    <Guidelines />
    <Await load={load}>{(saved) => <Editor saved={saved} onSaved={load.set} onStopped={load.reload} />}</Await>
    {asking && <Customise topic={topic} onAgree={(agreed) => void rewrite.run(agreed)} onClose={() => setAsking(false)} />}
  </Page>;
}

function Editor({ saved, onSaved, onStopped }: { saved: SnowMd; onSaved: (saved: SnowMd) => void; onStopped: () => void }) {
  const api = useApi(), [draft, setDraft] = useSnowDraft(), text = draft ?? saved.text, long = text.length > SNOW_MD_MAX;
  const save = useAction(async (written: string) => {
    // A check that couldn't be made leaves the text saved, but not in use.
    try { onSaved(await api.saveSnowMd(written)); setDraft((now) => (now === written ? null : now)); } catch (error) { onStopped(); throw error; }
  });
  const unsaved = draft !== null && draft !== saved.text, waiting = saved.text !== saved.inUse;
  const state = unsaved ? "Not saved yet." : waiting ? `Saved but not in use.${saved.inUse ? " Your AI still follows the last version that passed the check." : ""}` : saved.inUse ? "In use for all your topics." : "Empty so your AI works the usual way.";
  return <>
    {save.problem && <ProblemNotice problem={save.problem} />}
    {!unsaved && saved.refused.length > 0 && <NotAllowed refused={saved.refused} perry={saved.perry}>Your text is saved but it isn't in use yet. Change this first:</NotAllowed>}
    <form className="snow-md-page" onSubmit={(e) => { e.preventDefault(); void save.run(text); }}>
      <textarea className="field" aria-label="snow.md" dir="auto" spellCheck placeholder={SUCH_AS} value={text} disabled={save.busy} onChange={(e) => setDraft(e.target.value)} />
      <div className="snow-md-foot">
        <Button type="submit" look="primary" disabled={save.busy || long || !(unsaved || waiting)}>{save.busy ? "Checking it" : "Save and use"}</Button>
        {waiting && !save.busy && <Button onClick={() => { setDraft(null); void save.run(saved.inUse); }}>Go back to the version in use</Button>}
        <span className="grow soft small" role="status">{state}</span>
        <span className={long ? "small" : "soft small"}>{number.format(text.length)} of {number.format(SNOW_MD_MAX)} characters</span>
      </div>
    </form>
    <p className="soft small">Your AI checks the text against the guidelines when you save it. After that it goes along with every request so a shorter one uses fewer tokens.</p>
  </>;
}
