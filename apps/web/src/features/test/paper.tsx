import { memo, useCallback, useEffect, useId, useRef, useState } from "react";
import type { OpenQuestion } from "@slate/shared";
import { formatCount } from "../../app/format.ts";
import { stored, useStored } from "../../app/use-kept.ts";
import { Button, Loading, Page } from "../../ui/index.tsx";
import { Answer, Ask, marks, total } from "../../ui/question/index.tsx";
import { Clock } from "./clock.tsx";
import { HandInCheck } from "./hand-in-check.tsx";
import { Navigator } from "./navigator.tsx";
import { flagsKey, NO_FLAGS, placeKey, questionsOn, type Sitting, type useSitting } from "./use-sitting.ts";

const SAVING = { saved: "Saved", saving: "Saving", retrying: "Not saved yet. Slate keeps trying, and your answers stay here." };

/** Every question on one page, answered in any order. */
export function Paper({ questions, sitting, test }: { questions: readonly OpenQuestion[]; sitting: Sitting; test: ReturnType<typeof useSitting> }) {
  const { session, answers, saving } = sitting;
  const [flagged, setFlagged] = useStored(flagsKey(session), NO_FLAGS);
  const [checking, setChecking] = useState(false);
  const list = useRef<HTMLOListElement>(null);
  const asked = questionsOn(session).map((id) => questions.find((q) => q.id === id));

  // Leaving saves at once, whether by changing tab or by hiding the window.
  useEffect(() => {
    const save = () => test.saveNow(session);
    document.addEventListener("visibilitychange", save);
    return () => { document.removeEventListener("visibilitychange", save); save(); };
  }, [session.id]);
  const write = useCallback((id: string, answer: string) => test.answer(session, id, answer), [session.id]);
  const reach = useCallback((number: number) => stored.set(placeKey(session), number, 0), [session.id]);
  const flag = useCallback((id: string) => setFlagged((now) => (now.includes(id) ? now.filter((x) => x !== id) : [...now, id])), [setFlagged]);
  const goTo = (number: number) => {
    const question = list.current?.children[number - 1];
    question?.scrollIntoView({ block: "start" });
    question?.querySelector<HTMLElement>("[tabindex]")?.focus({ preventScroll: true });
  };
  useEffect(() => { const last = stored.get(placeKey(session), 0); if (last) goTo(last); }, []);
  if (!asked.every((q) => q !== undefined)) return <Page title="Test"><Loading /></Page>;

  const items = asked.map((q, i) => ({ number: i + 1, answered: !!answers[q.id]?.trim(), flagged: flagged.includes(q.id) }));
  const answered = items.filter((item) => item.answered).length;
  return <Page title="Test" wide focus actions={<span className="soft">{formatCount(asked.length, "question")}, {marks(total(asked.map((q) => ({ awarded: 0, max: q.marks }))).max)}</span>}>
    <div className="test-paper"><div className="test-columns">
      <Navigator items={items} onGo={goTo} />
      <ol className="test-questions" ref={list}>{asked.map((q, i) => <PaperQuestion key={q.id} number={i + 1} question={q} answer={answers[q.id] ?? ""} flagged={flagged.includes(q.id)} onReach={reach} onWrite={write} onFlag={flag} />)}</ol>
    </div></div>
    <div className="question-actions test-bar">
      {session.endsAt && <Clock endsAt={session.endsAt} onEnd={() => test.handIn(session)} />}
      <span>{answered} of {asked.length} answered</span>
      <span className={saving === "retrying" ? "small" : "soft small"} role={saving === "retrying" ? "alert" : undefined}>{SAVING[saving]}</span>
      <Button look="primary" onClick={() => setChecking(true)}>Hand in the test</Button>
    </div>
    {checking && <HandInCheck items={items} onGo={goTo} onHandIn={() => test.handIn(session)} onClose={() => setChecking(false)} />}
  </Page>;
}

interface PaperQuestionProps { number: number; question: OpenQuestion; answer: string; flagged: boolean; onReach: (number: number) => void; onWrite: (id: string, answer: string) => void; onFlag: (id: string) => void }
/** Remembered between renders, so typing in one answer doesn't draw the whole paper again. */
const PaperQuestion = memo(function PaperQuestion({ number, question, answer, flagged, onReach, onWrite, onFlag }: PaperQuestionProps) {
  const id = useId();
  return <li className="test-question" onFocus={() => onReach(number)}>
    <span className="test-number pixel"><span className="sr">Question </span>{number}</span>
    <Ask question={question} id={id} note={<Button look="quiet" icon="flag" className={flagged ? "test-flag on" : "test-flag"} aria-pressed={flagged} onClick={() => onFlag(question.id)}>{flagged ? "Flagged" : "Flag"}<span className="sr"> question {number}</span></Button>}>
      <Answer question={question} askedBy={id} value={answer} onChange={(text) => onWrite(question.id, text)} />
    </Ask>
  </li>;
});
