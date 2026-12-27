import type { ReactNode } from "react";
import type { TopicDetail } from "@snow/shared";
import { useApi } from "../app/api-context.tsx";
import { Link, type Place } from "../app/router.tsx";
import { useAi } from "../app/use-ai.ts";
import { useAction } from "../app/use-load.ts";
import { Button } from "../ui/index.tsx";
import type { TabProps } from "./tabs.ts";

/** Material that no question, card or note has been made from yet. */
export const isWaiting = ({ sources, outline }: TopicDetail) => sources.some((s) => !outline.sourceIds.includes(s.id));

/** Why a topic's material isn't prepared, and what to do about it. Use it only when something is waiting or preparing has stopped. */
export function usePrepare({ topic, reload }: TabProps): { why: string; actions: ReactNode; /** No AI is connected. */ missing: boolean } {
  const api = useApi(), { ai, missing } = useAi();
  const start = useAction(async () => { await api.build(topic.id); reload(); });
  const settings: Place = { screen: "topic", topic: topic.id, tab: "settings" };
  if (missing) return { missing, why: "Snow Study needs an AI to turn this material into questions.", actions: <Link className="btn primary" to={settings}>Connect an AI</Link> };

  const { state, error, kind } = topic.build, failed = state === "failed";
  const why = start.error ?? (failed ? error : undefined) ?? "This material hasn't been turned into questions yet.";
  const reason = start.problem ? start.problem.kind : failed ? kind : undefined;
  // Trying again can't work until these are put right.
  const first = reason === "auth" ? <Link className="btn primary" to={settings}>Open Settings</Link>
    : reason === "limit" && ai?.plan ? <a className="btn primary" href={ai.plan.usageUrl} target="_blank" rel="noreferrer">Manage usage</a> : undefined;
  return { missing, why, actions: <>{first}<Button look={first ? undefined : "primary"} aria-disabled={start.busy} onClick={start.run}>{failed ? "Carry on" : "Prepare it"}</Button></> };
}
