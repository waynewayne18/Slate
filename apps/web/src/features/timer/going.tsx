import { AWAY_MS, studied, toStudyTime, type Clock } from "../../app/clock/clock.ts";
import { useClock } from "../../app/clock/provider.tsx";
import { formatDuration } from "../../app/format.ts";
import { Link } from "../../app/router.tsx";
import { Button, Notice } from "../../ui/index.tsx";
import { Face } from "./face.tsx";

/** Why it isn't running, unless the student paused it. */
const WHY: Partial<Record<NonNullable<Clock["stop"]>, string>> = {
  away: `Paused, because nothing was touched in Snow Study for ${AWAY_MS / 60_000} minutes. Those minutes aren't counted.`,
  closed: "Paused, because Snow Study was closed or your computer was asleep.",
};

/** The clock that is on. There is only one, so it can belong to another topic than the one on screen. */
export function Going({ clock, here }: { clock: Clock; here: string }) {
  const { pause, resume, finish, clear, error, retry } = useClock();
  const { stop, topic, kind } = clock, ms = studied(clock), why = stop && WHY[stop];
  return <Face clock={clock} ms={ms} running={!stop}>
    {error ? <Notice role="alert">Your time couldn't be saved. {error}</Notice>
      : stop === "time-up" ? <Notice>Time's up. {formatDuration(toStudyTime(clock)!.seconds)} went into your history.</Notice>
      : why && <Notice><div className="row"><span className="grow">{why}</span>{stop === "away" && <Link to={{ screen: "topic", topic: here, tab: "settings" }}>Change this in Settings</Link>}</div></Notice>}
    {topic.id !== here && <p>This counts for <Link to={{ screen: "topic", topic: topic.id, tab: "timer" }}><bdi>{topic.name}</bdi></Link>.</p>}
    <div className="row">
      {error ? <><Button look="primary" onClick={retry}>Try again</Button><Button onClick={clear}>Leave it out</Button></>
        : stop === "time-up" ? <Button look="primary" onClick={clear}>Set another</Button>
        : <>{stop ? <Button look="primary" icon="play" onClick={resume}>Carry on</Button> : <Button look="primary" icon="pause" onClick={pause}>Pause</Button>}<Button onClick={finish}>{kind === "timer" ? "End it early" : "Finish"}</Button></>}
    </div>
  </Face>;
}
