import { useState } from "react";
import { FINAL_ONE_IN, isGap, knownFrom, MAX_CONCEPTS_PER_CYCLE, QUESTIONS_PER_CONCEPT } from "@snow/engine";
import { inUse, type Attempt, type OpenQuestion, type Recall, type Session } from "@snow/shared";
import { useApi } from "../../app/api-context.tsx";
import { formatCount } from "../../app/format.ts";
import { Link } from "../../app/router.tsx";
import { useSettings } from "../../app/settings.tsx";
import { useAction, useLoad } from "../../app/use-load.ts";
import { Await, Button, Notice, Page } from "../../ui/index.tsx";
import { attemptsOf, marks, MissingAi, outOf, pastOf, PastSessions, ProblemNotice, Result, when } from "../../ui/question/index.tsx";
import { MoreButton, MoreNews } from "../more/index.tsx";
import type { TabProps } from "../tabs.ts";
import { asked, HowMany } from "./amount.tsx";
import { answeredIn, roundName } from "./plan.ts";
import { RunningOut } from "./running-out.tsx";
import { Restart } from "./restart.tsx";
import { SessionMap } from "./session-map.tsx";
import type { usePlay } from "../use-play.ts";

const gapsIn = (recalls: readonly Recall[], attempts: readonly Attempt[]) => { const known = knownFrom(recalls, attempts); return [...known.keys()].filter((id) => isGap(known, id)).length; };

interface WelcomeProps extends TabProps { questions: readonly OpenQuestion[]; smart: ReturnType<typeof usePlay> }

/** What the tab shows until the student starts or carries on. */
export function Welcome({ topic, reload, questions, smart }: WelcomeProps) {
  const api = useApi();
  const load = useLoad(() => Promise.all([api.currentSession(topic.id, "smart"), api.sessions(topic.id), api.attempts(topic.id), api.recalls(topic.id)]), topic.id);
  return <Page title="Smart questions" actions={<MoreButton topic={topic} reload={reload} what="questions" label="Add smart questions" />}><MoreNews topic={topic} reload={reload} /><Await load={load}>{([current, sessions, attempts, recalls]) => current
    ? <CarryOn session={current} questions={questions} attempts={attempts} onOpen={() => smart.show({ session: current })} onRestart={() => smart.restart(current)} />
    : <><Start topic={topic} reload={reload} questions={inUse(questions)} attempts={attempts} gaps={gapsIn(recalls, attempts)} onStart={smart.begin} />
        <LastSession sessions={sessions} attempts={attempts} onOpen={(session) => smart.show({ session, marked: attemptsOf(session, attempts) })} /></>}</Await></Page>;
}

/** The unfinished session, at the step it stopped on. */
function CarryOn({ session, questions, attempts, onOpen, onRestart }: { session: Session; questions: readonly OpenQuestion[]; attempts: readonly Attempt[]; onOpen: () => void; onRestart: () => Promise<void> }) {
  const [restarting, setRestarting] = useState(false), { answered, questions: all } = answeredIn(session);
  const over = session.position === session.steps.length, own = attemptsOf(session, attempts), last = own.toSorted((a, b) => a.at.localeCompare(b.at)).at(-1), question = questions.find((q) => q.id === last?.questionId);
  return <>
    <SessionMap session={session} now={session.position} />
    <p>{over ? "You've answered every question of this session." : `You've answered ${answered} of ${all} questions and stopped in ${roundName(session, session.position).toLowerCase()}.`} <span className="soft">Started on {when(session.startedAt)}.</span></p>
    <div className="row"><Button look="primary" onClick={onOpen}>{over ? "See your marks" : "Carry on"}</Button><Button icon="shuffle" onClick={() => setRestarting(true)}>Refresh questions</Button></div>
    {restarting && <Restart total={inUse(questions).length} unmarked={answered - own.length} onRestart={onRestart} onClose={() => setRestarting(false)} />}
    {!over && last && question && <details className="smart-last"><summary>Your last answer got {outOf(last)}</summary><Result question={question} attempt={last} /></details>}
  </>;
}

/** What a session will hold, drawn with the same blocks as its map. */
function Start({ topic, reload, questions, attempts, gaps, onStart }: TabProps & { questions: readonly OpenQuestion[]; attempts: readonly Attempt[]; /** How many concepts the student left out or mixed up when they wrote down what they know. */ gaps: number; onStart: () => Promise<void> }) {
  const { settings } = useSettings();
  const start = useAction(onStart);
  const perConcept = Map.groupBy(questions, (q) => q.conceptId);
  const count = asked(settings.smartQuestions, questions.length), concepts = Math.min(perConcept.size, Math.ceil(count / QUESTIONS_PER_CONCEPT)), severalCycles = concepts > MAX_CONCEPTS_PER_CYCLE;
  const worth = questions.map((q) => q.marks), least = Math.min(...worth), most = Math.max(...worth);
  const finalRound = Math.min(Math.floor(count / FINAL_ONE_IN), [...perConcept.values()].filter((list) => list.length > 1).length);
  const written = questions.some((q) => !q.options), kinds = !questions.some((q) => q.options) ? "Written" : written ? "Multiple choice and written" : "Multiple choice";
  return <>
    <p>A session goes in cycles. Each one teaches you with flashcards, then asks you questions that Snow Study marks. What you haven't been asked yet comes first. Stop whenever you like: it carries on from the same step next time.</p>
    <ol className="smart-plan">
      <Part kind="card" blocks={Math.min(4, count)} title="Flashcards">{severalCycles ? "At the start of each cycle, with what its questions need" : "With what the questions need"}</Part>
      <Part kind="question" blocks={Math.min(4, count)} title="Questions on what they cover">{kinds}, worth {least === most ? marks(most) : `${least} to ${marks(most)}`} each</Part>
      {severalCycles && <Part kind="question" blocks={2} title="Questions from earlier cycles">Mostly on what you've found hard</Part>}
      {finalRound > 0 && <Part kind="question" blocks={Math.min(5, finalRound)} title="A final round">{finalRound === 1 ? "One last question" : `Up to ${finalRound} questions on what the session covered`}</Part>}
    </ol>
    <p>{gaps ? <>This session begins with {formatCount(gaps, "gap")} from what you wrote in <Link to={{ screen: "topic", topic: topic.id, tab: "know" }}>What you know</Link>.</> : <>Know some of it already? <Link to={{ screen: "topic", topic: topic.id, tab: "know" }}>Write down what you know</Link> and the questions begin with your gaps.</>}</p>
    <HowMany total={questions.length} />
    <RunningOut topic={topic} reload={reload} questions={questions} attempts={attempts} count={count} />
    {topic.build.state === "running" && <Notice>More questions are still being written. A session you start now uses the {questions.length} that are ready.</Notice>}
    <MissingAi />
    {start.problem && <ProblemNotice problem={start.problem} />}
    <div className="row"><Button look="primary" disabled={start.busy} onClick={start.run}>{start.busy ? "Writing your flashcards" : "Start a session"}</Button>
      <span className="soft">{settings.showMarks === "immediately" ? "You'll see your mark after each answer." : "You'll see all your marks at the end."} <Link to={{ screen: "topic", topic: topic.id, tab: "settings" }}>Change this</Link></span></div>
  </>;
}

function Part({ kind, blocks, title, children }: { kind: "card" | "question"; blocks: number; title: string; children: React.ReactNode }) {
  return <li><span className="smart-map large" aria-hidden="true"><span className="smart-cycle">{Array.from({ length: blocks }, (_, i) => <i key={i} className={`${kind} ahead`} />)}</span></span><span><strong>{title}</strong><span className="soft">{children}</span></span></li>;
}

function LastSession({ sessions, attempts, onOpen }: { sessions: readonly Session[]; attempts: readonly Attempt[]; onOpen: (session: Session) => void }) {
  const smart = pastOf(sessions, "smart");
  return smart.length > 0 && <section className="stack"><h2>Past sessions</h2><PastSessions sessions={smart} attempts={attempts} onOpen={onOpen} /></section>;
}
