import { useState } from "react";
import type { Credits } from "@snow/shared";
import { useApi } from "../../app/api-context.tsx";
import { useAction, useRepeat } from "../../app/use-load.ts";
import { Button, Icon } from "../../ui/index.tsx";
import { OutsideLink } from "../../ui/outside-link.tsx";
import { Ready } from "./ready.tsx";
import { lookOf, Problem } from "./set-up.tsx";
import { State } from "./state.tsx";
import { useConnection, type ConnectionProps } from "./use-connection.ts";

const LOOK_AGAIN_MS = 3_000;
const pounds = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", trailingZeroDisplay: "stripIfInteger" });

/** How many credits are left, the packs there are to buy and the code that the credits belong to. Always open, because there is always more to buy. */
export function CreditsCard(props: ConnectionProps) {
  const { about, credits, detail, ready } = props.info;
  return <div className="panel credits">
    <p>{about}</p>
    <p className="row"><strong>{detail}</strong>{props.used && <State {...props} />}</p>
    {ready && <Ready {...props} />}
    {credits && <><Packs {...props} credits={credits} />{ready ? <Code {...props} /> : <HaveCode {...props} />}</>}
  </div>;
}

/** Paying happens on Stripe's page, so this waits until the credits are there. */
function Packs({ credits: { left, packs, pretend }, ...props }: ConnectionProps & { credits: Credits }) {
  const { buy } = useConnection(props), [paying, setPaying] = useState<{ url: string; had: number }>();
  const arrived = paying !== undefined && left > paying.had;
  const pay = useAction(async (pack: string) => {
    const { url } = await buy(pack);
    setPaying({ url, had: left });
    window.open(url, "_blank", "noopener");
  });
  useRepeat(props.reload, LOOK_AGAIN_MS, paying !== undefined && !arrived);
  return <>
    <div className="credit-packs">{packs.map(({ id, name, pence }) => <Button key={id} look={lookOf(props)} aria-disabled={pay.busy} onClick={() => pay.run(id)}><span>{name.replace("Snow Study ", "")}</span><b>{pounds.format(pence / 100)}</b></Button>)}</div>
    <p className="soft small">You pay on Stripe's page and the price has VAT in it. Credits don't run out over time.</p>
    {pretend && <p className="ai-problem">This is a test, so no real money is taken. Pay with the card number 4242 4242 4242 4242, any date to come and any three digits.</p>}
    <div role="status">{arrived ? <p>Thank you. Your credits are here.</p> : paying && <p>Your credits appear here as soon as you've paid. <OutsideLink href={paying.url}>Open the payment page again</OutsideLink></p>}</div>
    <Problem text={pay.error} />
  </>;
}

/** For using the same credits on another computer. The code is all there is, so it is only shown when asked for. */
function Code(props: ConnectionProps) {
  const api = useApi(), { disconnect } = useConnection(props), [code, setCode] = useState<string>(), [copied, setCopied] = useState(false);
  const show = useAction(async () => { setCode((await api.creditsCode(props.info.id)).code); });
  const copy = useAction(async () => { await navigator.clipboard.writeText(code!); setCopied(true); });
  const remove = useAction(disconnect);
  if (!code) return <><Button look="quiet" aria-disabled={show.busy} onClick={show.run}>Show my credits code</Button><Problem text={show.error} /></>;
  return <div className="credit-code">
    <p>This code is your credits. Type it into Snow Study on another computer to use them there too. Keep a copy somewhere safe, because whoever has it can spend them and nobody can look it up for you.</p>
    <code>{code}</code>
    <div className="row"><Button aria-disabled={copy.busy} onClick={copy.run}>{copied && <Icon name="tick" />}{copied ? "Copied" : "Copy code"}</Button><Button look="quiet" onClick={() => { setCode(undefined); setCopied(false); }}>Hide it</Button>{copied && <Button look="quiet" aria-disabled={remove.busy} onClick={remove.run}>Remove from this computer</Button>}</div>
    <Problem text={copy.error ?? remove.error} />
  </div>;
}

function HaveCode(props: ConnectionProps) {
  const { connect } = useConnection(props), [open, setOpen] = useState(false), [code, setCode] = useState("");
  const save = useAction(async () => { await connect(code.trim()); });
  if (!open) return <Button look="quiet" onClick={() => setOpen(true)}>I have a credits code</Button>;
  return <form onSubmit={(e) => { e.preventDefault(); void save.run(); }}>
    <label className="labelled">Credits code<span className="ai-key"><input className="field" autoFocus autoComplete="off" spellCheck={false} placeholder="SNOW-" value={code} onChange={(e) => setCode(e.target.value)} /><Button type="submit" disabled={!code.trim()} aria-disabled={save.busy}>{save.busy ? "Checking" : "Use this code"}</Button></span></label>
    <Problem text={save.error} />
  </form>;
}
