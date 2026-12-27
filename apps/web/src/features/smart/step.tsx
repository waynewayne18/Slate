import { useEffect, useRef, useState } from "react";
import { nextStep } from "@slate/engine";
import type { Card, OpenQuestion } from "@slate/shared";
import { useSettings } from "../../app/settings.tsx";
import { useKeys } from "../../app/use-keys.ts";
import { Flashcard } from "../../ui/flashcard/index.tsx";
import { Rate } from "../../ui/rate/index.tsx";
import { Button, Loading } from "../../ui/index.tsx";
import { Onward, ProblemNotice, QuestionForm, QuestionPage, Result } from "../../ui/question/index.tsx";
import { SideListButton, useSideList } from "../../ui/side-list/index.tsx";
import { MoreNews } from "../more/index.tsx";
import { OpenNotes } from "../notes/pop-up.tsx";
import type { TabProps } from "../tabs.ts";
import { QuestionList } from "./list.tsx";
import { answeredIn, placeIn, roundName, wayOn, whyAsked } from "./plan.ts";
import { SessionMap } from "./session-map.tsx";
import { draftOf, type Play, type usePlay } from "./use-play.ts";

interface StepProps extends TabProps { questions: readonly OpenQuestion[]; cards: readonly Card[]; play: Play; smart: ReturnType<typeof usePlay> }

/** The session map with the card, question or mark the student has reached. */
export function StepOnScreen({ play, ...rest }: StepProps) {
  const { session, result } = play, list = useSideList();
  const at = result?.at ?? session.position, { answered, questions } = answeredIn(session);
  const step = session.steps[at]!;
  const about = step.kind === "card" ? rest.cards.find((c) => c.id === step.cardId) : rest.questions.find((q) => q.id === step.questionId);
  useEffect(() => { scrollTo(0, 0); }, [at]);
  return <>
    <QuestionPage title={roundName(session, at)} actions={<><OpenNotes topic={rest.topic} concept={about?.conceptId} /><SideListButton list={list}>{answered} of {questions} answered</SideListButton></>}>
      <MoreNews topic={rest.topic} reload={rest.reload} />
      <div className="smart-place"><p className="soft">{placeIn(session, at)}</p><SessionMap session={session} now={at} /></div>
      <Step key={at} play={play} at={at} {...rest} />
    </QuestionPage>
    <QuestionList list={list} play={play} at={at} {...rest} />
  </>;
}

function Step({ topic, questions, cards, play, smart, at }: StepProps & { at: number }) {
  const { settings } = useSettings();
  const { session, result, busy, problem } = play, step = session.steps[at]!;
  if (step.kind === "card") {
    const card = cards.find((c) => c.id === step.cardId);
    const concept = topic.outline.categories.flatMap((c) => c.concepts).find((c) => c.id === card?.conceptId);
    const question = session.steps.findIndex((s, i) => i > at && s.kind === "question"), more = session.steps[at + 1]?.kind === "card";
    const onward = wayOn(session, at, nextStep(session, at));
    return card ? <CardStep card={card} concept={concept?.name} onward={onward} play={play} onNext={() => smart.complete(play)} {...(more ? { onSkip: () => void smart.goTo(play, question) } : {})} /> : <Loading />;
  }
  const question = questions.find((q) => q.id === step.questionId);
  if (!question) return <Loading />;
  const note = whyAsked(step);
  if (result) return <div><Result question={question} attempt={result.attempt} note={note} {...(result.again ? {} : { justMarked: topic.name })} /><Onward label={result.again ? "Carry on" : wayOn(session, at, session.position)} busy={busy} problem={problem} onGo={() => smart.show({ session })} /></div>;
  return <QuestionForm question={question} draft={draftOf(session, question.id)} note={note} marked={settings.showMarks === "immediately"} busy={busy} problem={problem} onSend={(answer) => smart.complete(play, answer)} />;
}

interface CardStepProps { card: Card; concept?: string; onward: string; play: Play; onNext: () => void; /** Only when more cards follow this one. */ onSkip?: () => void }

function CardStep({ card, concept, onward, play, onNext, onSkip }: CardStepProps) {
  const [flipped, setFlipped] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const flip = () => setFlipped((f) => !f), next = play.busy ? undefined : onNext;
  useKeys({ " ": flip, Enter: next, ArrowRight: next });
  // Each side takes the focus, so that Space and Enter mean the same after a button was pressed.
  useEffect(() => { box.current?.focus({ preventScroll: true }); }, [flipped]);
  return <div className="smart-card" ref={box} tabIndex={-1}>
    <Flashcard card={card} flipped={flipped} onFlip={flip} label={concept} />
    {flipped && <Rate what="cards" id={card.id} text={`${card.front}\n\n${card.back}`} />}
    {play.problem && <ProblemNotice problem={play.problem} />}
    <div className="question-actions">
      {flipped ? <><Button look="primary" onClick={next}>{onward}</Button><Button look="quiet" onClick={flip}>Turn it back</Button></>
        : <><Button look="primary" onClick={flip}>Show the answer</Button><Button look="quiet" onClick={next}>{onward}</Button></>}
      {onSkip && <Button look="quiet" onClick={() => { if (!play.busy) onSkip(); }}>Skip to the questions</Button>}
      <span className="question-hint small soft">Space turns it, Enter moves on</span>
    </div>
  </div>;
}
