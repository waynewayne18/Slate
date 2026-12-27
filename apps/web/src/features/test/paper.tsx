import { memo, useCallback, useEffect, useId, useRef, useState } from "react";
import type { OpenQuestion } from "@snow/shared";
import { formatCount } from "../../app/format.ts";
import { useStored } from "../../app/use-kept.ts";
import { Button, Loading } from "../../ui/index.tsx";
import { Answer, Ask, marks, QuestionPage, total } from "../../ui/question/index.tsx";
import { SideListButton, useSideList } from "../../ui/side-list/index.tsx";
import { MoreNews } from "../more/index.tsx";
import type { TabProps } from "../tabs.ts";
import { Clock } from "./clock.tsx";
import { HandInCheck } from "./hand-in-check.tsx";
import { QuestionList } from "./list.tsx";
import { flagsKey, NO_FLAGS, placeKey, questionsOn, type Sitting, type SittingActions } from "./use-sitting.ts";

const SAVING = { saved: "Saved", saving: "Saving", retrying: "Not saved yet. Snow Study keeps trying, and your answers stay here." };

/** Every question on one page, answered in any order. */
export function Paper({ topic, reload, questions, sitting, test }: TabProps & { questions: readonly OpenQuestion[]; sitting: Sitting; test: SittingActions }) {
  const { session, answers, saving } = sitting;
  const [flagged, setFlagged] = useStored(flagsKey(session), NO_FLAGS);
  const [checking, setChecking] = useState(false), side = useSideList();
  const [last, setLast] = useStored(placeKey(session), 0), [opened] = useState(last);
  const list = useRef<HTMLOListElement>(null);
  const asked = questionsOn(session).map((id) => questions.find((q) => q.id === id));

  // Leaving saves at once, whether by changing tab or by hiding the window.
  useEffect(() => {
    const save = () => test.saveNow(session);
    document.addEventListener("visibilitychange", save);
    return () => { document.removeEventListener("visibilitychange", save); save(); };
  }, [test, session]);
  const write = useCallback((id: string, answer: string) => test.answer(session, id, answer), [test, session]);
  const reach = setLast;
  const flag = useCallback((id: string) => setFlagged((now) => (now.includes(id) ? now.filter((x) => x !== id) : [...now, id])), [setFlagged]);
  const goTo = (number: number) => {
    const question = list.current?.children[number - 1];
    question?.scrollIntoView({ block: "start" });
    question?.querySelector<HTMLElement>("[tabindex]")?.focus({ preventScroll: true });
  };
  useEffect(() => { if (opened) goTo(opened); }, [opened]);
  if (!asked.every((q) => q !== undefined)) return <QuestionPage title="Test"><Loading /></QuestionPage>;

  const items = asked.map((q, i) => ({ number: i + 1, answered: !!answers[q.id]?.trim(), flagged: flagged.includes(q.id) }));
  const answered = items.filter((item) => item.answered).length;
  return <><QuestionPage title="Test" focus actions={<><span className="soft">{formatCount(asked.length, "question")}, {marks(total(asked.map((q) => ({ awarded: 0, max: q.marks }))).max)}</span><SideListButton list={side}>{answered} of {asked.length} answered</SideListButton></>}>
    <MoreNews topic={topic} reload={reload} />
    <ol className="test-questions" ref={list}>{asked.map((q, i) => <PaperQuestion key={q.id} number={i + 1} question={q} answer={answers[q.id] ?? ""} flagged={flagged.includes(q.id)} onReach={reach} onWrite={write} onFlag={flag} />)}</ol>
    <div className="question-actions test-bar">
      {session.endsAt && <Clock endsAt={session.endsAt} onEnd={() => test.handIn(session)} />}
      <span>{answered} of {asked.length} answered</span>
      <span className={saving === "retrying" ? "small" : "soft small"} role={saving === "retrying" ? "alert" : undefined}>{SAVING[saving]}</span>
      <Button look="primary" onClick={() => setChecking(true)}>Hand in the test</Button>
    </div>
    {checking && <HandInCheck items={items} onGo={goTo} onHandIn={() => test.handIn(session)} onClose={() => setChecking(false)} />}
  </QuestionPage>
  <QuestionList topic={topic} reload={reload} list={side} items={items} current={last || 1} timed={!!session.endsAt} onGo={goTo} onRestart={() => test.restart(session)} /></>;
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
