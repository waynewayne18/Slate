import type { ConnectionInfo } from "@snow/shared";
import { OutsideLink } from "../../ui/outside-link.tsx";
import { Ready } from "./ready.tsx";
import { SignIn } from "./set-up.tsx";
import { State } from "./state.tsx";
import type { ConnectionProps } from "./use-connection.ts";

/** An AI that costs nothing. Always open, with every step up to the first question, because it is meant for someone who has never used one in an app. */
export function FreeCard({ free, ...props }: ConnectionProps & { free: NonNullable<ConnectionInfo["free"]> }) {
  const { info } = props, { name, about, detail, help, ready, waiting, fetching } = info, busy = waiting || fetching !== undefined;
  return <section className="panel free">
    <header><h3>{name}</h3><span className="free-tag pixel">Free</span></header>
    <p>{free.gives}</p>
    {ready ? <><State {...props} /><p>{detail}</p><Ready {...props} /></> : <ol>
      {free.steps.map(({ label, url }) => <li key={url}><OutsideLink href={url}>{label}</OutsideLink></li>)}
      <li><span>Come back here and connect it</span><SignIn {...props} />{busy && <p className="small">{detail}</p>}</li>
    </ol>}
    {!ready && help && <p className="small"><OutsideLink href={help.url}>{help.label}</OutsideLink></p>}
    <details className="small"><summary>Good to know</summary><p className="soft">{about}</p></details>
  </section>;
}
