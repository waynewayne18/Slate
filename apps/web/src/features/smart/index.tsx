import { useApi } from "../../app/api-context.tsx";
import { useLoad } from "../../app/use-load.ts";
import { useRewrites } from "../../app/use-rewrites.ts";
import { Await, Page } from "../../ui/index.tsx";
import { MarkingSession } from "../../ui/question/index.tsx";
import { NotReady } from "../not-ready.tsx";
import type { TabProps } from "../tabs.ts";
import { End } from "./end.tsx";
import { StepOnScreen } from "./step.tsx";
import { usePlay } from "../use-play.ts";
import { Welcome } from "./welcome.tsx";
import "./smart.css";

/** Cards and questions in cycles. Nothing starts until the student asks for it, and it always carries on from the exact step. */
export function SmartQuestions({ topic, reload }: TabProps) {
  const api = useApi(), smart = usePlay(topic.id), { play } = smart;
  // A session can use questions that were written since this list was loaded, so a new one asks again.
  const load = useLoad(() => Promise.all([api.questions(topic.id), api.cards(topic.id)]), topic.id, `${topic.made.questions}/${topic.made.cards}/${useRewrites(topic.id)[0]}/${play?.session.id}`);
  if (!load.data) return <Page title="Smart questions"><Await load={load}>{() => null}</Await></Page>;
  const [questions, cards] = load.data;
  if (!questions.length) return <Page title="Smart questions"><NotReady topic={topic} reload={reload} what="questions" /></Page>;
  if (!play) return <Welcome topic={topic} reload={reload} questions={questions} smart={smart} />;
  if (play.marked) return <End topic={topic} reload={reload} questions={questions} attempts={play.marked} onAgain={smart.begin} />;
  if (play.session.position === play.session.steps.length && !play.result) return <MarkingSession topic={topic} session={play.session} problem={play.problem} onAgain={() => smart.finish(play.session)} />;
  return <StepOnScreen topic={topic} reload={reload} questions={questions} cards={cards} play={play} smart={smart} />;
}
