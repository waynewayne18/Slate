import { MAX_CARDS_PER_CYCLE, MAX_CONCEPTS_PER_CYCLE } from "@slate/engine";
import type { Attempt, Card, OpenQuestion, Session, TopicDetail } from "@slate/shared";
import { useApi } from "../../app/api-context.tsx";
import { Link } from "../../app/router.tsx";
import { useSettings } from "../../app/settings.tsx";
import { useAction, useLoad } from "../../app/use-load.ts";
import { Await, Button, Notice, Page } from "../../ui/index.tsx";
import { attemptsOf, marks, MissingAi, outOf, PastSessions, ProblemNotice, Result, when } from "../../ui/question/index.tsx";
import { MoreButton, MoreNews } from "../more/index.tsx";
import type { TabProps } from "../tabs.ts";
import { roundName, stepName } from "./plan.ts";
import { SessionMap } from "./session-map.tsx";
import type { usePlay } from "./use-play.ts";

interface WelcomeProps extends TabProps { questions: readonly OpenQuestion[]; cards: readonly Card[]; smart: ReturnType<typeof usePlay> }

/** What the tab shows until the student starts or carries on. */
export function Welcome({ topic, reload, questions, cards, smart }: WelcomeProps) {
  const api = useApi();
  const load = useLoad(() => Promise.all([api.currentSession(topic.id, "smart"), api.sessions(topic.id), api.attempts(topic.id)]), topic.id);
  return <Page title="Smart questions" actions={<MoreButton topic={topic} reload={reload} what="questions" />}><MoreNews topic={topic} reload={reload} /><Await load={load}>{([current, sessions, attempts]) => current
    ? <CarryOn session={current} questions={questions} attempts={attempts} onOpen={() => smart.show({ session: current })} />
    : <><Start topic={topic} questions={questions} cards={cards} onStart={smart.begin} />
        <LastSession sessions={sessions} attempts={attempts} onOpen={(session) => smart.show({ session, marked: attemptsOf(session, attempts) })} /></>}</Await></Page>;
}

/** The unfinished session, at the step it stopped on. */
function CarryOn({ session, questions, attempts, onOpen }: { session: Session; questions: readonly OpenQuestion[]; attempts: readonly Attempt[]; onOpen: () => void }) {
  const over = session.position === session.steps.length, last = attemptsOf(session, attempts).at(-1), question = questions.find((q) => q.id === last?.questionId);
  return <>
    <SessionMap session={session} done={session.position} now={session.position} />
    <p>{over ? "You've been through every step of this session." : `You stopped at ${stepName(session, session.position)}, in ${roundName(session, session.position).toLowerCase()}.`} <span className="soft">Started on {when(session.startedAt)}.</span></p>
    <div><Button look="primary" onClick={onOpen}>{over ? "See your marks" : "Carry on"}</Button></div>
    {!over && last && question && <details className="smart-last"><summary>Your last answer got {outOf(last)}</summary><Result question={question} attempt={last} /></details>}
  </>;
}

/** What a session will hold, drawn with the same blocks as its map. */
function Start({ topic, questions, cards, onStart }: { topic: TopicDetail; questions: readonly OpenQuestion[]; cards: readonly Card[]; onStart: () => Promise<void> }) {
  const { settings } = useSettings();
  const start = useAction(onStart);
  const perConcept = Map.groupBy(questions, (q) => q.conceptId), used = cards.filter((c) => perConcept.has(c.conceptId)).length;
  const severalCycles = perConcept.size > MAX_CONCEPTS_PER_CYCLE;
  const worth = questions.map((q) => q.marks), least = Math.min(...worth), most = Math.max(...worth);
  const finalRound = [...perConcept.values()].filter((list) => list.length > 1).length;
  const written = questions.some((q) => !q.options), kinds = !questions.some((q) => q.options) ? "Written" : written ? "Multiple choice and written" : "Multiple choice";
  return <>
    <p>A session goes through the whole topic in cycles. Each one shows you a few flashcards, then asks you questions that Slate marks. Stop whenever you like: it carries on from the same step next time.</p>
    <ol className="smart-plan">
      {used > 0 && <Part kind="card" blocks={Math.min(MAX_CARDS_PER_CYCLE, used)} title={used === 1 ? "A flashcard" : "Flashcards"}>{severalCycles ? `Up to ${MAX_CARDS_PER_CYCLE} at the start of each cycle` : "To look at before the questions"}</Part>}
      <Part kind="question" blocks={Math.min(4, questions.length)} title={used === 0 ? "Questions" : `Questions on what ${used === 1 ? "it covers" : "they cover"}`}>{kinds}, worth {least === most ? marks(most) : `${least} to ${marks(most)}`} each</Part>
      {severalCycles && <Part kind="question" blocks={2} title="Questions from earlier cycles">Mostly on what you've found hard</Part>}
      {finalRound > 0 && <Part kind="question" blocks={Math.min(5, finalRound)} title="A final round">{finalRound === 1 ? "One last question" : `One question on each of ${finalRound} concepts`}</Part>}
    </ol>
    {topic.build.state === "running" && <Notice>More questions are still being written. A session you start now uses the {questions.length} that are ready.</Notice>}
    <MissingAi />
    {start.problem && <ProblemNotice problem={start.problem} />}
    <div className="row"><Button look="primary" disabled={start.busy} onClick={start.run}>Start a session</Button>
      <span className="soft">{settings.showMarks === "immediately" ? "You'll see your mark after each answer." : "You'll see all your marks at the end."} <Link to={{ screen: "topic", topic: topic.id, tab: "settings" }}>Change this</Link></span></div>
  </>;
}

function Part({ kind, blocks, title, children }: { kind: "card" | "question"; blocks: number; title: string; children: React.ReactNode }) {
  return <li><span className="smart-map large" aria-hidden="true"><span className="smart-cycle">{Array.from({ length: blocks }, (_, i) => <i key={i} className={`${kind} ahead`} />)}</span></span><span><strong>{title}</strong><span className="soft">{children}</span></span></li>;
}

function LastSession({ sessions, attempts, onOpen }: { sessions: readonly Session[]; attempts: readonly Attempt[]; onOpen: (session: Session) => void }) {
  const smart = sessions.filter((s) => s.mode === "smart" && s.finishedAt);
  return smart.length > 0 && <section className="stack"><h2>Past sessions</h2><PastSessions sessions={smart} attempts={attempts} onOpen={onOpen} /></section>;
}
