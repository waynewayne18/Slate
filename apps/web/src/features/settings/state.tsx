import { Icon } from "../../ui/index.tsx";
import type { ConnectionProps } from "./use-connection.ts";

/** Whether an AI is in use, in a word or two. */
export function State({ info: { ready, waiting, fetching, setup, detail }, used }: ConnectionProps) {
  if (used) return <span className="ai-used"><Icon name="tick" />In use</span>;
  return <span className="soft">{setup === "credits" ? detail : ready ? "Connected" : fetching !== undefined ? "Downloading" : waiting ? "Waiting for you to sign in" : "Not connected"}</span>;
}
