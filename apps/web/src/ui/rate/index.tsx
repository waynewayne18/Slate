import { useState } from "react";
import type { Rating } from "@slate/shared";
import { useRatings, useSuggestion } from "../../app/ratings.tsx";
import { Link, usePlace } from "../../app/router.tsx";
import type { Problem } from "../../app/problem.ts";
import { Button } from "../index.tsx";
import { Report } from "../report.tsx";
import "./rate.css";

const REASONS = [["easy", "Too easy"], ["hard", "Too hard"], ["vague", "Too vague"], ["wrong", "Wrong"], ["outside", "Not in my notes"]] as const;
const NAMES = { questions: "question", cards: "flashcard", notes: "section" } satisfies Record<Rating["what"], string>;

/** Thumbs up or down. A thumbs down asks for the reason, which can be left out. In a list, the hint would only repeat itself. */
export function Rate({ what, id, text, inList }: { what: Rating["what"]; id: string; /** For a report. */ text: string; inList?: boolean | undefined }) {
  const ratings = useRatings(), [suggestion] = useSuggestion(), place = usePlace(), [problem, setProblem] = useState<Problem>();
  if (!ratings) return null;
  const rating = ratings.of(what, id), name = NAMES[what];
  const rate = async (good: boolean | null, why?: Rating["why"]) => setProblem(await ratings.rate({ what, id, good, ...(why ? { why } : {}) }));
  const thumb = (good: boolean) => <Button look="quiet" icon={good ? "good" : "bad"} className={rating?.good === good ? "chosen" : ""} aria-pressed={rating?.good === good} aria-label={`${good ? "Good" : "Bad"} ${name}`} title={`${good ? "Good" : "Bad"} ${name}`} onClick={() => void rate(rating?.good === good ? null : good)} />;
  return <div className="rate" role="group" aria-label={`Rate this ${name}`}>
    <div className="rate-thumbs">{thumb(true)}{thumb(false)}
      {!inList && <span className="soft small">hint: your feedback will help the agent adapt to your learning style over time</span>}
    </div>
    {rating?.good === false && <div className="rate-why">
      <span className="small">What's wrong with it?</span>
      {REASONS.map(([why, label]) => <button key={why} type="button" aria-pressed={rating.why === why} onClick={() => void rate(false, rating.why === why ? undefined : why)}>{label}</button>)}
      <Report what={name} text={text} />
      {what !== "notes" && <span className="soft small">You won't get this {name} again. Press the thumb once more to keep it.</span>}
    </div>}
    {problem && <p className="small" role="alert">{problem.message}</p>}
    {rating && suggestion && place.screen === "topic" && <p className="small">Your agent has spotted a pattern in your ratings. <Link to={{ ...place, tab: "slate-md" }}>See its suggestion</Link></p>}
  </div>;
}
