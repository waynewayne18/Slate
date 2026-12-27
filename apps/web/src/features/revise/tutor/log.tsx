import { memo, useDeferredValue, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { TUTOR } from "@slate/shared";
import { Button, Icon } from "../../../ui/index.tsx";
import { Report } from "../../../ui/report.tsx";
import type { Exchange, Pending } from "./conversation.ts";
import { splitQuote } from "./quote.ts";
import { Reply } from "./reply.tsx";

/** How many exchanges are drawn to begin with, and how many more each time the student asks for earlier ones. */
const STEP = 12;

/**
 * The conversation. A new question goes to the top of the window and its reply is written under it, so nothing moves while it is being read.
 * It never scrolls by itself apart from that.
 */
export function Log({ past, pending, starters, onAsk }: { past: Exchange[]; pending: Pending | undefined; starters: string[]; onAsk: (question: string) => void }) {
  const log = useRef<HTMLDivElement>(null), end = useRef<HTMLDivElement>(null);
  const [first, setFirst] = useState(() => Math.max(0, past.length - STEP));
  const [atEnd, setAtEnd] = useState(true);
  const asking = pending ? past.length : undefined;
  const [held, setHeld] = useState(asking);
  if (asking !== undefined && asking !== held) setHeld(asking);

  const toEnd = () => { log.current!.scrollTop = log.current!.scrollHeight; };
  useLayoutEffect(toEnd, []);
  useLayoutEffect(() => { if (asking !== undefined) log.current!.scrollTop = log.current!.querySelector<HTMLElement>(".held")!.offsetTop; }, [asking]);

  // Earlier messages go in above, so what was on screen has to be put back where it was.
  const below = useRef(0);
  const earlier = () => { below.current = log.current!.scrollHeight - log.current!.scrollTop; setFirst(Math.max(0, first - STEP)); };
  useLayoutEffect(() => { if (below.current) log.current!.scrollTop = log.current!.scrollHeight - below.current; }, [first]);

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setAtEnd(entry!.isIntersecting), { root: log.current, rootMargin: "0px 0px 32px" });
    observer.observe(end.current!);
    return () => observer.disconnect();
  }, []);

  const suggestions = !pending && starters.length > 0 && <ul className="tutor-starters">{starters.map((text) => <li key={text}><button type="button" onClick={() => onAsk(text)}><Icon name="next" size={12} />{text}</button></li>)}</ul>;
  const last = past.length - 1;
  return <div className="tutor-window">
    <div ref={log} className="tutor-log" role="log" aria-label="Conversation" aria-busy={!!pending} tabIndex={0}>
      {first > 0 && <Button look="quiet" onClick={earlier}>Show earlier messages</Button>}
      {past.slice(first).map((exchange, i) => <Turn key={first + i} {...exchange} held={first + i === held} done>{first + i === last && suggestions}</Turn>)}
      {pending && <Turn key={past.length} question={pending.question} reply={pending.reply} held>{!pending.reply && <Waiting status={pending.status} />}</Turn>}
      {!past.length && !pending && <div className="tutor-hello"><p>I'm {TUTOR}, your tutor. Ask me about anything in your notes. I can put it another way, give examples, or write more questions for this topic.</p>{suggestions}</div>}
      <div ref={end} />
    </div>
    {!atEnd && <Button className="tutor-down" onClick={toEnd}>Go to the end</Button>}
  </div>;
}

const Turn = memo(function Turn({ question, reply, held, done, children }: Exchange & { held: boolean; /** Nothing more is coming. */ done?: boolean; children?: ReactNode }) {
  const { quote, text } = splitQuote(question ?? "");
  // Reading Markdown takes longer than a piece of text takes to arrive, so typing and scrolling go first.
  const written = useDeferredValue(reply);
  return <div className={held ? "tutor-turn held" : "tutor-turn"}>
    {question && <div className="tutor-question"><span className="sr">You asked: </span>{quote && <blockquote>{quote}</blockquote>}{text && <p>{text}</p>}</div>}
    {written && <Reply text={written} />}
    {done && reply && <Report what={`something ${TUTOR} said`} text={reply} />}
    {children}
  </div>;
});

const Waiting = ({ status }: { status: string | undefined }) => <div className="tutor-waiting"><div className="loading"><i /><i /><i /></div><span className={status ? "" : "sr"}>{status ?? `${TUTOR} is thinking`}</span></div>;
