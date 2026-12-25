import { TUTOR, type ConnectionInfo } from "@slate/shared";
import { useAi } from "../../app/use-ai.ts";
import { Await, Icon } from "../../ui/index.tsx";
import { OutsideLink } from "../../ui/outside-link.tsx";
import { Ready } from "./ready.tsx";
import { CheckAgain, KeyForm, SignIn } from "./set-up.tsx";
import type { ConnectionProps } from "./use-connection.ts";

/** Every way this copy of Slate can reach an AI. Nothing here knows about any one company: it all comes from `ConnectionInfo`. */
export function YourAi() {
  const { ai, missing, ...load } = useAi();
  return <section className="ais">
    <h2>Your AI</h2>
    <p className="soft">Slate uses it to write your questions and notes, mark your answers and run {TUTOR}, your tutor.</p>
    <Await load={load}>{(connections) => <ul>{connections.map((info) => <li key={info.id} className="ai"><Connection info={info} used={info === ai && !missing} missing={missing} reload={load.reload} /></li>)}</ul>}</Await>
  </section>;
}

const setUp: Record<ConnectionInfo["setup"], typeof SignIn> = { "sign-in": SignIn, key: KeyForm, installed: CheckAgain };

function Connection(props: ConnectionProps) {
  const { info: { name, about, detail, help, ready, setup }, used } = props, SetUp = setUp[setup];
  return <>
    <header className="ai-head"><h3>{name}</h3>{used && <strong className="ai-used"><Icon name="tick" />In use</strong>}</header>
    <p className="soft">{about}</p>
    <p>{detail}{!ready && help && <> <OutsideLink href={help.url}>{help.label}</OutsideLink></>}</p>
    {ready ? <Ready {...props} /> : <SetUp {...props} />}
  </>;
}
