import type { ConnectionInfo } from "@snow/shared";
import { useSettings } from "../../app/settings.tsx";
import { useAction } from "../../app/use-load.ts";
import { Button, Notice } from "../../ui/index.tsx";
import { OutsideLink } from "../../ui/outside-link.tsx";
import { lookOf, Problem } from "./set-up.tsx";
import { useConnection, type ConnectionProps } from "./use-connection.ts";

/** What a student can do with a connection that works. */
export function Ready(props: ConnectionProps) {
  const { info, used } = props, { id, setup, plan } = info;
  const { change } = useSettings(), { disconnect } = useConnection(props);
  const leave = useAction(disconnect);
  return <>
    {used && <PlanWelcome info={info} />}
    <div className="ai-controls">
      {used ? <ModelChoice info={info} /> : <Button look={lookOf(props)} onClick={() => change({ connection: id })}>Use this one</Button>}
      {used && plan && <span>Using {plan.name}. <OutsideLink href={plan.usageUrl}>Manage usage</OutsideLink></span>}
      {(setup === "key" || setup === "sign-in") && <Button look="quiet" aria-disabled={leave.busy} onClick={leave.run}>{setup === "key" ? "Remove key" : "Sign out"}</Button>}
    </div>
    <Problem text={leave.error} />
  </>;
}

function ModelChoice({ info: { id, models } }: { info: ConnectionInfo }) {
  const { settings, change } = useSettings(), picked = settings.models[id] ?? models[0]?.id;
  // A plan can lose a model that was picked before.
  const gone = models.length > 0 && !models.some((m) => m.id === picked);
  if (models.length < 2 && !gone) return null;
  return <label className="ai-model">Model <select className="field" value={gone ? "" : picked} onChange={(e) => change({ models: { ...settings.models, [id]: e.target.value } })}>
    {gone && <option value="" disabled>Choose one</option>}
    {models.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
  </select></label>;
}

/** Said once, after the first sign-in that spends a plan the student already has. OpenAI asks for these words. */
function PlanWelcome({ info: { id, name, setup, plan } }: { info: ConnectionInfo }) {
  const { settings: { dismissed }, change } = useSettings(), message = `plan/${id}`;
  if (!plan || setup !== "sign-in" || dismissed.includes(message)) return null;
  return <Notice><div className="ai-welcome">
    <h4>You're using your {plan.name}</h4>
    <p>Snow Study's AI requests use your {plan.name}. You can manage usage in {name} settings.</p>
    <div className="row"><Button onClick={() => change({ dismissed: [...dismissed, message] })}>Got it</Button><OutsideLink href={plan.usageUrl}>Manage usage</OutsideLink></div>
  </div></Notice>;
}
