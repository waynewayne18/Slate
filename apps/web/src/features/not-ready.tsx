import { Link } from "../app/router.tsx";
import { Empty } from "../ui/index.tsx";
import { usePrepare } from "./prepare.tsx";
import type { TabProps } from "./tabs.ts";

type NotReadyProps = TabProps & { /** A plural, such as "flashcards". */ what: string };

/** What a tab shows until its first part is ready: why there is nothing yet, and the way on. */
export function NotReady(props: NotReadyProps) {
  const { topic: { id, name, build, sources, outline }, what } = props;
  if (build.state === "running") return <Empty creature={name} title={`Your ${what} are being written`}><p>They appear here as soon as the first part is ready. You can leave this page meanwhile.</p></Empty>;
  if (!sources.length) return <Empty creature={name} title={`No ${what} yet`}><p>Add your notes or slides, and your AI makes {what} from them.</p><Link className="btn primary" to={{ screen: "topic", topic: id, tab: "material" }}>Add material</Link></Empty>;
  // Once part of a topic is prepared, the strip above every tab offers to do the rest.
  if (outline.categories.length) return <Empty creature={name} title={`No ${what} yet`}><p>They appear here once the rest of this topic is prepared.</p></Empty>;
  return <Unprepared {...props} />;
}

function Unprepared({ what, ...props }: NotReadyProps) {
  const { why, actions } = usePrepare(props);
  return <Empty creature={props.topic.name} title={`No ${what} yet`}><p>{why}</p><div className="row">{actions}</div></Empty>;
}
