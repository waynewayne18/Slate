import { useState, type ReactNode } from "react";
import { PRIVACY_PAGE, type ConnectionInfo } from "@snow/shared";
import { useAi } from "../../app/use-ai.ts";
import { Await, Choice, Icon } from "../../ui/index.tsx";
import { OutsideLink } from "../../ui/outside-link.tsx";
import { Report } from "../../ui/report.tsx";
import { CreditsShop } from "./credits.tsx";
import { FreeHint } from "./free-hint.tsx";
import { Ready } from "./ready.tsx";
import { CheckAgain, KeyForm, SignIn } from "./set-up.tsx";
import type { ConnectionProps } from "./use-connection.ts";

/** Every way this copy of Snow Study can reach an AI. Nothing here knows about any one company: it all comes from `ConnectionInfo`. */
export function YourAi() {
  const { ai, missing, ...load } = useAi();
  return <section className="ais">
    <h2>Your AI</h2>
    <FreeHint />
    <Await load={load}>{(connections) => {
      const props = (info: ConnectionInfo) => ({ info, used: info === ai && !missing, missing, reload: load.reload });
      const keys = connections.filter(needsKey);
      return <div>
        {connections.filter((info) => !needsKey(info)).map((info) => <Connection key={info.id} {...props(info)} />)}
        {keys.length > 0 && <AddKey connections={keys.map(props)} />}
      </div>;
    }}</Await>
    <p className="small">An AI can get things wrong or write something it shouldn't. <Report what="something the AI wrote" text="" /></p>
    <p className="small">Your notes and answers go to the AI you choose. <OutsideLink href={PRIVACY_PAGE}>How Snow Study treats your data</OutsideLink></p>
  </section>;
}

/** One way to reach an AI, folded up until it is used or wanted. */
const Row = ({ name, state, on, open, children }: { name: string; state: string; /** Whether it is the one in use. */ on?: boolean; open?: boolean; children: ReactNode }) => <details className="ai" open={open}>
  <summary><Icon name="right" /><h3>{name}</h3><span className={on ? "ai-used" : "soft"}>{on && <Icon name="tick" />}{state}</span></summary>
  <div className="ai-inside">{children}</div>
</details>;

const needsKey = ({ setup, ready }: ConnectionInfo) => setup === "key" && !ready;

/** The companies that take a key and don't have one yet share one place, because the steps are the same for each. */
function AddKey({ connections }: { connections: readonly ConnectionProps[] }) {
  const [picked, setPicked] = useState<string>();
  const company = connections.find((c) => c.info.id === picked) ?? connections[0]!, { id, about, help } = company.info;
  return <Row name="Use an API key" state={connections.map(({ info }) => info.name).join(", ")}>
    <Choice legend="Company" value={id} onChange={setPicked} options={connections.map(({ info }) => ({ value: info.id, label: info.name }))} />
    <p className="soft">{about}</p>
    {help && <p><OutsideLink href={help.url}>{help.label}</OutsideLink></p>}
    <KeyForm key={id} {...company} />
  </Row>;
}

const setUp: Record<ConnectionInfo["setup"], typeof SignIn> = { "sign-in": SignIn, key: KeyForm, installed: CheckAgain, credits: CreditsShop };

function Connection(props: ConnectionProps) {
  const { info: { name, about, detail, help, ready, setup, waiting, fetching }, used } = props, SetUp = setUp[setup];
  const state = used ? "In use" : setup === "credits" ? detail : ready ? "Connected" : fetching !== undefined ? "Downloading" : waiting ? "Waiting for you to sign in" : "Not connected";
  return <Row name={name} state={state} on={used} open={used || waiting === true || fetching !== undefined}>
    <p className="soft">{about}</p>
    <p>{detail}{!ready && help && <> <OutsideLink href={help.url}>{help.label}</OutsideLink></>}</p>
    {ready && <Ready {...props} />}
    {/* There is always more to buy. */}
    {(!ready || setup === "credits") && <SetUp {...props} />}
  </Row>;
}
