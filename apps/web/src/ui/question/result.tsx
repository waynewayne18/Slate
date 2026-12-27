import { useEffect, useId, useRef, type ReactNode } from "react";
import type { Attempt, OpenQuestion, PointResult } from "@slate/shared";
import { Creature, Hearts, Icon, Prose } from "../index.tsx";
import { Rate } from "../rate/index.tsx";
import { letter } from "./answer.tsx";
import { Ask } from "./ask.tsx";
import { outOf } from "./marks.ts";

interface ResultProps {
  question: OpenQuestion;
  attempt: Attempt;
  note?: ReactNode;
  /** The topic's name, if this has only just been marked. The marks are then read out, and the topic's creature hops for full ones. */
  justMarked?: string;
  /** One of several, under a heading of their own. */
  inList?: boolean;
}

/** A marked answer: the marks, what earned them, and a model answer. */
export function Result({ question, attempt, note, justMarked, inList }: ResultProps) {
  const id = useId(), heading = inList ? "h3" : "h2";
  return <article className="result" aria-labelledby={id}><Ask question={question} id={id} note={note}>
    {question.options ? <MarkedOptions options={question.options} attempt={attempt} /> : <Section title="Your answer" heading={heading}>{attempt.answer.trim() ? <p dir="auto" className="your-answer">{attempt.answer}</p> : <p className="soft">You left this blank.</p>}</Section>}
    <Marks attempt={attempt} justMarked={justMarked} />
    {attempt.points.length > 0 && <ul className="points">{attempt.points.map((point, i) => <Point key={i} {...point} />)}</ul>}
    <Section title={question.options ? "Why" : "Model answer"} heading={heading}><Prose text={attempt.modelAnswer} className="model-answer" /></Section>
    <Rate what="questions" id={question.id} text={`${question.prompt}\n\n${attempt.modelAnswer}`} inList={inList} />
  </Ask></article>;
}

const Section = ({ title, heading: Heading, children }: { title: string; heading: "h2" | "h3"; children: ReactNode }) => <section className="result-section"><Heading>{title}</Heading>{children}</section>;

function Marks({ attempt, justMarked }: Pick<ResultProps, "attempt" | "justMarked">) {
  const { awarded, max, feedback } = attempt;
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!justMarked) return;
    box.current?.focus({ preventScroll: true });
    box.current?.scrollIntoView({ block: "start" });
  }, [justMarked]);
  return <div className="result-marks" ref={box} role="group" aria-label={`${outOf(attempt)}. ${feedback}`} tabIndex={-1}>
    <div><p className="result-total"><Hearts awarded={awarded} max={max} /><strong className="pixel">{outOf(attempt)}</strong></p><p dir="auto">{feedback}</p></div>
    {justMarked && <Creature name={justMarked} fill={awarded / max} size={64} motion={awarded === max ? "hop" : undefined} />}
  </div>;
}

function Point({ point, awarded, max, reason }: PointResult) {
  const earned = awarded === max ? "Earned" : awarded ? "Partly earned" : "Not earned";
  return <li className={awarded ? "point earned" : "point"}>
    <Icon name={awarded ? "tick" : "close"} /><div><span className="sr">{earned}: </span><Prose text={point} /><p className="soft" dir="auto">{reason}</p></div><span className="pixel">{awarded} of {max}</span>
  </li>;
}

function MarkedOptions({ options, attempt }: { options: string[]; attempt: Attempt }) {
  return <ul className="options">{options.map((text, i) => {
    const right = i === attempt.answerIndex, chosen = attempt.answer === String(i);
    return <li key={i} className={`option notched marked ${right ? "right" : chosen ? "wrong" : ""}`}>
      <b>{letter(i)}</b><Prose text={text} />
      {(right || chosen) && <span className="option-mark"><Icon name={right ? "tick" : "close"} />{chosen ? "Your answer" : "Right answer"}</span>}
    </li>;
  })}</ul>;
}
