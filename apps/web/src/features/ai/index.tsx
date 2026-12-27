import { useState, type ReactNode } from "react";
import { PRIVACY_PAGE, type ConnectionInfo } from "@snow/shared";
import { useSettings } from "../../app/settings.tsx";
import { useAi } from "../../app/use-ai.ts";
import { Await, Choice, Icon, Notice, Page } from "../../ui/index.tsx";
import { OutsideLink } from "../../ui/outside-link.tsx";
import { Report } from "../../ui/report.tsx";
import { CreditsCard } from "./credits.tsx";
import { FreeCard } from "./free-card.tsx";
import { Ready } from "./ready.tsx";
import { CheckAgain, KeyForm, SignIn } from "./set-up.tsx";
import { State } from "./state.tsx";
import type { ConnectionProps } from "./use-connection.ts";
import "./ai.css";

/** Every way this copy of Snow Study can reach an AI. Nothing here knows about any one company: it all comes from `ConnectionInfo`. */
export function Ai() {
  const { ai, missing, ...load } = useAi(), { error } = useSettings();
  return <Page title="Your AI">
    {error && <Notice role="alert">{error}</Notice>}
    <Await load={load}>{(connections) => {
      const props = (info: ConnectionInfo) => ({ info, used: info === ai && !missing, missing, reload: load.reload });
      const own = connections.filter((info) => !info.free && info.setup !== "credits"), keys = own.filter(needsKey);
      return <>
        <section className="ais">
          <h2>Free options</h2>
          <p>These cost nothing but may perform worse than paid models. There's a limit on how much you can use them.</p>
          <div className="frees">{connections.map((info) => info.free && <FreeCard key={info.id} free={info.free} {...props(info)} />)}</div>
        </section>
        {connections.map((info) => info.setup === "credits" && <section key={info.id} className="ais"><h2>{info.name}</h2><CreditsCard {...props(info)} /></section>)}
        <section className="ais">
          <h2>Your own plan or key</h2>
          <div>
            {own.filter((info) => !needsKey(info)).map((info) => <Connection key={info.id} {...props(info)} />)}
            {keys.length > 0 && <AddKey connections={keys.map(props)} />}
          </div>
        </section>
      </>;
    }}</Await>
    <footer className="ais-word small">
      <p>An AI can get things wrong or write something it shouldn't. <Report what="something the AI wrote" text="" /></p>
      <p>Your notes and answers go to the AI you choose. <OutsideLink href={PRIVACY_PAGE}>How Snow Study treats your data</OutsideLink></p>
    </footer>
  </Page>;
}

/** One way to reach an AI, folded up until it is used or wanted. */
const Row = ({ name, state, open, children }: { name: string; state: ReactNode; open?: boolean; children: ReactNode }) => <details className="ai" open={open}>
  <summary><Icon name="right" /><h3>{name}</h3>{state}</summary>
  <div className="ai-inside">{children}</div>
</details>;

const needsKey = ({ setup, ready }: ConnectionInfo) => setup === "key" && !ready;

/** The companies that take a key and don't have one yet share one place, because the steps are the same for each. */
function AddKey({ connections }: { connections: readonly ConnectionProps[] }) {
  const [picked, setPicked] = useState<string>();
  const company = connections.find((c) => c.info.id === picked) ?? connections[0]!, { id, about, help } = company.info;
  return <Row name="Use an API key" state={<span className="soft">{connections.map(({ info }) => info.name).join(", ")}</span>}>
    <Choice legend="Company" value={id} onChange={setPicked} options={connections.map(({ info }) => ({ value: info.id, label: info.name }))} />
    <p className="soft">{about}</p>
    {help && <p><OutsideLink href={help.url}>{help.label}</OutsideLink></p>}
    <KeyForm key={id} {...company} />
  </Row>;
}

const setUp: Record<Exclude<ConnectionInfo["setup"], "credits">, typeof SignIn> = { "sign-in": SignIn, key: KeyForm, installed: CheckAgain };

function Connection(props: ConnectionProps) {
  const { info: { name, about, detail, help, ready, setup, waiting, fetching }, used } = props, SetUp = setup === "credits" ? undefined : setUp[setup];
  return <Row name={name} state={<State {...props} />} open={used || waiting === true || fetching !== undefined}>
    <p className="soft">{about}</p>
    <p>{detail}{!ready && help && <> <OutsideLink href={help.url}>{help.label}</OutsideLink></>}</p>
    {ready ? <Ready {...props} /> : SetUp && <SetUp {...props} />}
  </Row>;
}
