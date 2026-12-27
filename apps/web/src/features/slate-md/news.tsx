import { formatCount } from "../../app/format.ts";
import { Button, Loading, Notice } from "../../ui/index.tsx";
import { ProblemNotice } from "../../ui/question/index.tsx";
import { NotAllowed } from "./guidelines.tsx";
import type { useRewrite } from "./use-rewrite.ts";

const NOW = { "slate.md": "Adding to slate.md", questions: "Writing your questions again", cards: "Writing your flashcards again", notes: "Writing your revision notes again" };
const DONE = { questions: "new question", cards: "new flashcard", notes: "new section" };

/** How a change is getting on, and how it ended until the student closes that. */
export function News({ now, ended, forget }: ReturnType<typeof useRewrite>) {
  if (now) return <Notice role="status"><div className="slate-md-now"><Loading /><span>{NOW[now]}.{now !== "slate.md" && " This can take several minutes. You can keep studying, and the old ones stay until the new ones are ready."}</span></div></Notice>;
  if (!ended) return null;
  const { done, added, refused, problem } = ended, close = <Button look="quiet" icon="close" aria-label="Close this message" onClick={forget} />;
  const written = done.filter(({ count }) => count).map(({ what, count }) => formatCount(count, DONE[what]));
  const said = [added && "slate.md now has your new line, and your AI follows it.", written.length && `Finished: ${written.join(" and ")}.`, done.some(({ what, count }) => !count && what) && "Where nothing usable came back, your old ones are still there. You can ask again.", done.some(({ what }) => what === "questions") && "A session you've already started keeps its questions. Press Refresh questions there to get the new ones."].filter(Boolean).join(" ");
  return <>
    {said && <Notice><div className="row"><span className="grow">{said}</span>{!problem && !refused && close}</div></Notice>}
    {refused && <><NotAllowed refused={refused}>slate.md has the new line, but it isn't in use, because something in the file goes against the guidelines:</NotAllowed>{!problem && <div className="row"><Button onClick={forget}>Close these messages</Button></div>}</>}
    {problem && <ProblemNotice problem={{ ...problem, message: `${problem.message} What was finished before that is in place, and the rest is as it was.` }}>{close}</ProblemNotice>}
  </>;
}
