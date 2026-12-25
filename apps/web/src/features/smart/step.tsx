import { useEffect, useRef, useState } from "react";
import type { Card, OpenQuestion, TopicDetail } from "@slate/shared";
import { useSettings } from "../../app/settings.tsx";
import { useKeys } from "../../app/use-keys.ts";
import { Flashcard } from "../../ui/flashcard/index.tsx";
import { Button, Loading } from "../../ui/index.tsx";
import { Onward, ProblemNotice, QuestionForm, QuestionPage, Result } from "../../ui/question/index.tsx";
import { placeIn, roundName, wayOn, whyAsked } from "./plan.ts";
import { SessionMap } from "./session-map.tsx";
import { draftOf, type Play, type usePlay } from "./use-play.ts";

interface StepProps { topic: TopicDetail; questions: readonly OpenQuestion[]; cards: readonly Card[]; play: Play; smart: ReturnType<typeof usePlay> }

/** The session map with the card, question or mark the student has reached. */
export function StepOnScreen({ play, ...rest }: StepProps) {
  const { session, result } = play;
  const at = result ? session.position - 1 : session.position;
  useEffect(() => { scrollTo(0, 0); }, [at]);
  return <QuestionPage title={roundName(session, at)} actions={<span className="soft">{placeIn(session, at)}</span>}>
    <SessionMap session={session} done={session.position} now={at} />
    <Step key={at} play={play} at={at} {...rest} />
  </QuestionPage>;
}

function Step({ topic, questions, cards, play, smart, at }: StepProps & { at: number }) {
  const { settings } = useSettings();
  const { session, result, busy, problem } = play, step = session.steps[at]!, onward = wayOn(session, at);
  if (step.kind === "card") {
    const card = cards.find((c) => c.id === step.cardId);
    const concept = topic.outline.categories.flatMap((c) => c.concepts).find((c) => c.id === card?.conceptId);
    const more = session.steps[at + 1]?.kind === "card";
    return card ? <CardStep card={card} concept={concept?.name} onward={onward} play={play} onNext={() => smart.complete(play)} {...(more ? { onSkip: () => smart.skipCards(play) } : {})} /> : <Loading />;
  }
  const question = questions.find((q) => q.id === step.questionId);
  if (!question) return <Loading />;
  const note = whyAsked(step);
  if (result) return <div><Result question={question} attempt={result} note={note} justMarked={topic.name} /><Onward label={onward} busy={busy} problem={problem} onGo={() => smart.show({ session })} /></div>;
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
    {play.problem && <ProblemNotice problem={play.problem} />}
    <div className="question-actions">
      {flipped ? <><Button look="primary" onClick={next}>{onward}</Button><Button look="quiet" onClick={flip}>Turn it back</Button></>
        : <><Button look="primary" onClick={flip}>Show the answer</Button><Button look="quiet" onClick={next}>{onward}</Button></>}
      {onSkip && <Button look="quiet" onClick={() => { if (!play.busy) onSkip(); }}>Skip to the questions</Button>}
      <span className="question-hint small soft">Space turns it, Enter moves on</span>
    </div>
  </div>;
}
