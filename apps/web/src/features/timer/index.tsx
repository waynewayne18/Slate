import { useClock } from "../../app/clock/provider.tsx";
import { useApi } from "../../app/api-context.tsx";
import { useLoad } from "../../app/use-load.ts";
import { Await, Page } from "../../ui/index.tsx";
import type { TabProps } from "../tabs.ts";
import { Going } from "./going.tsx";
import { History } from "./history.tsx";
import { SetUp } from "./set-up.tsx";
import "./timer.css";

/** A timer or a stopwatch, and how long this topic has been studied with them. */
export function TimerTab({ topic }: TabProps) {
  const api = useApi(), { clock, saves } = useClock();
  const load = useLoad(() => api.studyTimes(topic.id), topic.id, saves);
  return <Page title="Timer">
    {clock ? <Going clock={clock} here={topic.id} /> : <SetUp topic={topic} />}
    <Await load={load}>{(times) => <History topic={topic.id} times={times} reload={load.reload} />}</Await>
  </Page>;
}
