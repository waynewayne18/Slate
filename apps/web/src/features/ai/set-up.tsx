import { useState } from "react";
import { useAction, useRepeat } from "../../app/use-load.ts";
import { Blocks, Button } from "../../ui/index.tsx";
import { OutsideLink } from "../../ui/outside-link.tsx";
import { useConnection, type ConnectionProps } from "./use-connection.ts";

export const Problem = ({ text }: { text: string | undefined }) => text && <p className="ai-problem" role="alert">{text}</p>;

/** The loud button is for a student who has no AI yet. To someone who has one, the others are only there if wanted. */
export const lookOf = ({ missing }: ConnectionProps) => (missing ? "primary" : undefined);

const SHOW_AGAIN_MS = 500;
export function SignIn(props: ConnectionProps) {
  const { connect, disconnect } = useConnection(props), { name, waiting, fetching } = props.info;
  const [url, setUrl] = useState<string>();
  const start = useAction(async () => {
    const { url } = await connect();
    setUrl(url);
    if (url) window.open(url, "_blank", "noopener");
  });
  const cancel = useAction(disconnect);
  // A program may have to be downloaded first. Then `connect` only answers once that is over, and this shows how far it is.
  useRepeat(props.reload, SHOW_AGAIN_MS, start.busy);
  const percent = Math.floor((fetching ?? 0) * 100);
  return <>
    {fetching !== undefined && <div className="ai-fetching"><Blocks value={percent} max={100} count={20} label={`${percent}% downloaded`} /><span className="pixel">{percent}%</span></div>}
    <div className="row"><Button look={lookOf(props)} aria-disabled={start.busy || fetching !== undefined} onClick={start.run}>Continue with {name}</Button>{(waiting || fetching !== undefined) && <Button aria-disabled={cancel.busy} onClick={cancel.run}>Cancel</Button>}</div>
    {/* A browser may stop a page from opening by itself. */}
    {waiting && url && <p className="small">Page didn't open? <OutsideLink href={url}>Open it here.</OutsideLink></p>}
    <Problem text={start.error ?? cancel.error} />
  </>;
}

export function KeyForm(props: ConnectionProps) {
  const { connect } = useConnection(props);
  const [key, setKey] = useState("");
  const save = useAction(async () => { await connect(key.trim()); setKey(""); });
  return <form onSubmit={(e) => { e.preventDefault(); void save.run(); }}>
    <label className="labelled">{props.info.name} API key<span className="ai-key"><input className="field" type="password" autoComplete="off" spellCheck={false} value={key} onChange={(e) => setKey(e.target.value)} /><Button look={lookOf(props)} type="submit" disabled={!key.trim()} aria-disabled={save.busy}>{save.busy ? "Checking" : "Save key"}</Button></span></label>
    <Problem text={save.error} />
  </form>;
}

export function CheckAgain(props: ConnectionProps) {
  const { connect } = useConnection(props);
  const check = useAction(() => connect());
  // It fails with the detail that already stands above, and saying it twice wouldn't show that anything was checked.
  return <><Button aria-disabled={check.busy} onClick={check.run}>{check.busy ? "Checking" : "Check again"}</Button><Problem text={check.error === props.info.detail ? "Nothing has changed yet." : check.error} /></>;
}
