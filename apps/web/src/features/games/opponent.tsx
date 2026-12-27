import { useEffectEvent, useLayoutEffect, useRef } from "react";
import { TUTOR } from "@snow/shared";
import { Perry } from "../../ui/perry/index.tsx";
import type { Line } from "./banter-lines.ts";
import { flight, SHOWS, type Tumble } from "./tumble.ts";

const SIZE = 96;
/** How far behind Perry each faint copy flies. */
const GHOSTS_MS = [240, 160, 80];

interface OpponentProps extends Line { tumble: Tumble | undefined; /** Perry is back beside the court. */ onLanded: () => void }

/** Perry beside the court, with the face and the words of the moment. */
export function Opponent({ mood, says, tumble, onLanded }: OpponentProps) {
  const seat = useRef<HTMLSpanElement>(null);
  return <aside className="opponent">
    <span ref={seat} className={tumble ? "opponent-seat empty" : "opponent-seat"}><Perry mood={mood} size={SIZE} /></span><strong>{TUTOR}</strong><div aria-live="polite"><p>{says}</p></div>
    {tumble && <Flying key={tumble} tumble={tumble} seat={seat} onLanded={onLanded} />}
  </aside>;
}

/** Perry in the air, over the whole page. Nothing under it stops working. */
function Flying({ tumble, seat, onLanded }: { tumble: Tumble; seat: React.RefObject<HTMLElement | null>; onLanded: () => void }) {
  const sky = useRef<HTMLDivElement>(null), landed = useEffectEvent(onLanded);
  useLayoutEffect(() => {
    const { left, top, width, height } = seat.current!.getBoundingClientRect(), { clientWidth, clientHeight } = document.documentElement;
    const frames = flight(tumble, { width: clientWidth, height: clientHeight }, { x: left + width / 2, y: top + height / 2 }, SIZE)
      .map(({ x, y, turned, scale }) => ({ transform: `translate(${x - SIZE / 2}px, ${y - SIZE / 2}px) rotate(${turned}deg) scale(${scale})` }));
    const flights = [...sky.current!.children].map((one, i) => one.animate(frames, { duration: SHOWS[tumble].ms, delay: GHOSTS_MS[i] ?? 0, fill: "both" }));
    // Perry is the last of them, and sets off first.
    const perry = flights.at(-1)!;
    perry.onfinish = () => landed();
    return () => { perry.onfinish = null; for (const one of flights) one.cancel(); };
  }, [tumble, seat]);
  return <div ref={sky} className="opponent-sky" aria-hidden="true">{[...GHOSTS_MS, 0].map((behind) => <span key={behind}><Perry mood="silly" size={SIZE} /></span>)}</div>;
}
