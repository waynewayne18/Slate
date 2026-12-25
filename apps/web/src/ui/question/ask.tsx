import { useEffect, useRef, type ComponentProps, type ReactNode } from "react";
import type { OpenQuestion } from "@slate/shared";
import { Page } from "../index.tsx";
import { Prose } from "../prose.tsx";
import { FigureView, roomFor } from "./figure.tsx";
import { marks } from "./marks.ts";

interface AskProps {
  question: OpenQuestion;
  /** Goes on the question's text, so that the answer can be labelled by it. */
  id: string;
  /** Beside the marks, such as why this question has come up. */
  note?: ReactNode;
  /** A new question takes the focus, so that it is read out and the next Tab reaches its answer. */
  focus?: boolean;
  /** The answer, or the place for one. */
  children: ReactNode;
}

/** What is asked. A figure stands beside the text and the answer when it fits there, and between them when it doesn't. */
export function Ask({ question, id, note, focus, children }: AskProps) {
  const { figure } = question;
  const text = useRef<HTMLDivElement>(null);
  useEffect(() => { if (focus) text.current?.focus({ preventScroll: true }); }, [focus]);
  return <div className="question">
    <div className={`question-parts ${figure ? roomFor(figure) : ""}`}>
      <div className="question-text">
        <div className="question-top"><span className="pixel">{marks(question.marks)}</span>{note}</div>
        <div id={id} ref={text} tabIndex={-1}><Prose text={question.prompt} className="question-prompt" /></div>
      </div>
      {figure && <FigureView figure={figure} />}
      <div className="question-answer">{children}</div>
    </div>
  </div>;
}

/** A page with one question at a time. A wide figure may use the empty room to the right of it, so that the question, the figure and the answer are in sight together. */
export const QuestionPage = (props: ComponentProps<typeof Page>) => <div className="question-room"><Page {...props} /></div>;
