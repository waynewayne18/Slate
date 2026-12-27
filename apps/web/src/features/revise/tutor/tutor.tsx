import { useEffect, useEffectEvent, type KeyboardEvent, type RefObject } from "react";
import { TUTOR } from "@slate/shared";
import { usePerry } from "../../../app/use-perry.ts";
import { Button } from "../../../ui/index.tsx";
import { Perry } from "../../../ui/perry/index.tsx";
import { ProblemNotice } from "../../../ui/question/problem.tsx";
import type { WrittenSection } from "../../notes/sections.ts";
import { startersFor } from "../sections.ts";
import { Log } from "./log.tsx";
import { useConversation } from "./use-conversation.ts";
import "./tutor.css";

interface TutorProps { topic: string; /** The section being read, which the suggestions are about. */ section: WrittenSection | undefined; box: RefObject<HTMLTextAreaElement | null>; /** Only when it can be closed. */ onClose?: () => void }

/** The chat about the notes. */
export function Tutor({ topic, section, box, onClose }: TutorProps) {
  const { past, pending, quote, draft, problem, askNow, write, send, load, pickQuote } = useConversation(topic);
  const { mood, says } = usePerry(past?.length);
  const arrive = useEffectEvent(load);
  useEffect(() => { arrive(); }, [topic]);
  const asked = new Set([...(past ?? []), ...(pending ? [pending] : [])].flatMap((e) => e.question ?? []));
  const keys = (e: KeyboardEvent) => {
    // While an accent or a character is still being composed, Enter only confirms it.
    if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
    e.preventDefault();
    send();
  };
  return <div className={pending ? "tutor busy" : "tutor"}>
    <header className="tutor-head"><Perry mood={mood} size={48} /><div><h2>{TUTOR}</h2>{says && <p className="soft small">{says}</p>}</div>{onClose && <Button look="quiet" icon="close" aria-label="Close the chat" onClick={onClose} />}</header>
    {past || pending ? <Log key={past ? "loaded" : "loading"} past={past ?? []} pending={pending} starters={section ? startersFor(section, asked) : []} onAsk={askNow} />
      : problem ? <div className="tutor-log"><Button onClick={load}>Load the conversation again</Button></div>
      : <div className="loading" role="status"><i /><i /><i /><span className="sr">Loading the conversation</span></div>}
    <form className="tutor-form" onSubmit={(e) => { e.preventDefault(); send(); }}>
      {problem && <ProblemNotice problem={problem} />}
      {quote && <div className="tutor-quote"><blockquote>{quote}</blockquote><Button look="quiet" icon="close" aria-label="Remove the quote" onClick={() => pickQuote("")} /></div>}
      <textarea ref={box} className="field" aria-label={`Ask ${TUTOR}`} placeholder="Ask about your notes" rows={2} enterKeyHint="send" value={draft} onChange={(e) => write(e.target.value)} onKeyDown={keys} />
      <Button type="submit" look="primary" disabled={!!pending || !(quote || draft.trim())} onMouseDown={(e) => e.preventDefault()}>Send</Button>
    </form>
  </div>;
}
