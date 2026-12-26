import { Button, Icon } from "../../ui/index.tsx";
import { Link } from "../router.tsx";
import { digits, studied } from "./clock.ts";
import { useClock } from "./provider.tsx";
import "./corner.css";

/** The clock at the top right of every page, for as long as there is one. It leads to the Timer tab. */
export function Corner() {
  const { clock, pause, resume, clear, error } = useClock();
  if (!clock || (clock.stop === "finished" && !error)) return null;
  const { kind, topic, stop } = clock, name = kind === "timer" ? "Timer" : "Stopwatch", done = studied(clock), up = stop === "time-up";
  return <div className={up ? "corner up" : stop ? "corner paused" : "corner"} role="group" aria-label={name}>
    <Link className="corner-time" to={{ screen: "topic", topic: topic.id, tab: "timer" }} title={`Open the ${name.toLowerCase()}`}>
      <Icon name={kind === "timer" ? "timer" : "clock"} />
      <strong role={up ? "alert" : "timer"}>{up ? "Time's up" : digits(clock, done)}</strong>
      {error ? <span className="corner-word">Not saved</span> : stop && !up && <span className="corner-word">Paused</span>}
    </Link>
    {error ? null : up ? <Button look="quiet" icon="close" aria-label="Put the timer away" onClick={clear} />
      : stop ? <Button look="quiet" icon="play" aria-label="Carry on" onClick={resume} />
      : <Button look="quiet" icon="pause" aria-label="Pause" onClick={pause} />}
  </div>;
}
