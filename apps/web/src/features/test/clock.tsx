import { useEffect, useEffectEvent, useState } from "react";
import { Icon } from "../../ui/index.tsx";
import { timeLeft, WARN_MS, warning } from "./words.ts";

const WARNING_STAYS_MS = 20_000;

/** The time left on the paper. It is worked out from when the paper ends, so closing Snow Study or a sleeping computer doesn't stop it. */
export function Clock({ endsAt, onEnd }: { endsAt: string; onEnd: () => void }) {
  const end = Date.parse(endsAt);
  const [opened] = useState(Date.now), [now, setNow] = useState(opened);
  const left = end - now, over = left <= 0;
  // Once, when the last minutes begin or when the paper is opened during them.
  const warnedAt = Math.max(end - WARN_MS, opened), warn = !over && now >= warnedAt && now < warnedAt + WARNING_STAYS_MS;
  const timeUp = useEffectEvent(onEnd);
  useEffect(() => {
    if (over) { timeUp(); return; }
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [over]);
  return <>
    <p className="test-warning" role="alert">{warn && warning(end - warnedAt)}</p>
    <span className={left <= WARN_MS ? "test-clock late" : "test-clock"}><Icon name="clock" /><span className="pixel">{timeLeft(left)}</span></span>
  </>;
}
