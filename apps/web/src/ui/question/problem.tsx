import { useEffect, useRef, type ReactNode } from "react";
import type { Problem } from "../../app/problem.ts";
import { Link, usePlace } from "../../app/router.tsx";
import { useAi } from "../../app/use-ai.ts";
import { Notice } from "../index.tsx";

export { problemOf, type Problem } from "../../app/problem.ts";

/** What went wrong, with a way on. Its `children` are usually a button that tries again. It comes into view by itself, because a long answer can hide it. */
export function ProblemNotice({ problem, children }: { problem: Problem; children?: ReactNode }) {
  const box = useRef<HTMLDivElement>(null), { ai } = useAi();
  // Only a connection that spends a plan the student already has knows where to see it.
  const usage = problem.kind === "limit" ? ai?.plan?.usageUrl : undefined;
  useEffect(() => { box.current?.scrollIntoView({ block: "nearest" }); }, [problem, usage]);
  return <div ref={box}><Notice role="alert"><div className="row"><span className="grow">{problem.message}</span>{problem.kind === "auth" && <ToSettings>Open Settings</ToSettings>}{usage && <a className="btn" href={usage} target="_blank" rel="noreferrer">Manage usage</a>}{children}</div></Notice></div>;
}

/** Said before a student starts something they couldn't finish. */
export const MissingAi = () => useAi().missing && <ConnectAi>Written answers are marked by your AI, and none is connected yet.</ConnectAi>;
export const ConnectAi = ({ children }: { children: string }) => <Notice><div className="row"><span className="grow">{children} There are free ones.</span><ToSettings>Connect an AI</ToSettings></div></Notice>;

/** The topic's own settings when there is a topic, so that its sidebar stays. */
function ToSettings({ children }: { children: string }) {
  const place = usePlace();
  return <Link className="btn" to={place.screen === "topic" ? { ...place, tab: "settings" } : { screen: "settings" }}>{children}</Link>;
}
