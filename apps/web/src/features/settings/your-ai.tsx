import { useState } from "react";
import { PRIVACY_PAGE, TUTOR, type ConnectionInfo } from "@snow/shared";
import { useAi } from "../../app/use-ai.ts";
import { Await, Choice, Icon } from "../../ui/index.tsx";
import { OutsideLink } from "../../ui/outside-link.tsx";
import { Report } from "../../ui/report.tsx";
import { FreeHint } from "./free-hint.tsx";
import { Ready } from "./ready.tsx";
import { CheckAgain, KeyForm, SignIn } from "./set-up.tsx";
import type { ConnectionProps } from "./use-connection.ts";

/** Every way this copy of Snow Study can reach an AI. Nothing here knows about any one company: it all comes from `ConnectionInfo`. */
export function YourAi() {
  const { ai, missing, ...load } = useAi();
  return <section className="ais">
    <h2>Your AI</h2>
    <p className="soft">Snow Study uses it to write your questions and notes, mark your answers and run {TUTOR}, your tutor.</p>
    <FreeHint />
    <p className="small">An AI can get things wrong, or write something it shouldn't. <Report what="something the AI wrote" text="" /></p>
    <p className="small">Your notes and answers go to the AI you choose. <OutsideLink href={PRIVACY_PAGE}>How Snow Study treats your data</OutsideLink></p>
    <Await load={load}>{(connections) => {
      const props = (info: ConnectionInfo) => ({ info, used: info === ai && !missing, missing, reload: load.reload });
      const keys = connections.filter(needsKey);
      return <ul>
        {connections.filter((info) => !needsKey(info)).map((info) => <li key={info.id} className="ai"><Connection {...props(info)} /></li>)}
        {keys.length > 0 && <li className="ai"><AddKey connections={keys.map(props)} /></li>}
      </ul>;
    }}</Await>
  </section>;
}

const needsKey = ({ setup, ready }: ConnectionInfo) => setup === "key" && !ready;

/** The companies that take a key and don't have one yet share one place, because the steps are the same for each. */
function AddKey({ connections }: { connections: readonly ConnectionProps[] }) {
  const [picked, setPicked] = useState<string>();
  const company = connections.find((c) => c.info.id === picked) ?? connections[0]!, { id, about, help } = company.info;
  return <>
    <header className="ai-head"><h3>Use an API key</h3></header>
    <Choice legend="Company" value={id} onChange={setPicked} options={connections.map(({ info }) => ({ value: info.id, label: info.name }))} />
    <p className="soft">{about}</p>
    {help && <p><OutsideLink href={help.url}>{help.label}</OutsideLink></p>}
    <KeyForm key={id} {...company} />
  </>;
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
