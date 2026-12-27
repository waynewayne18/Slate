import type { AiProvider, Connections } from "@snow/core";
import { SnowError, type ConnectionInfo } from "@snow/shared";
import { PREVIEW, signedOut } from "../connections.ts";

const SIGN_IN_MS = 6_000, PAY_MS = 6_000;
const noCredits: ConnectionInfo = {
  id: "snow-credits", name: "Snow Study credits", setup: "credits", ready: false, detail: "No credits yet", models: [],
  about: "Pay as you go without an account anywhere else. What you study goes through Snow Study's server to Anthropic's AI. The server doesn't keep it.",
  credits: { left: 0, perThousandWords: 80, pretend: true, packs: [{ id: "500", name: "500 Snow Study credits", pence: 500 }, { id: "1050", name: "1,050 Snow Study credits", pence: 1000 }, { id: "2200", name: "2,200 Snow Study credits", pence: 2000 }] },
};
const installed: ConnectionInfo = { id: "installed", name: "Another program", setup: "installed", ready: false, detail: "Not found on this computer", models: [], about: "Stands for an AI program that is installed and signed in already." };

/** Connections that really change, without reaching anyone. A sign-in works after a few seconds, and any key does except "bad". */
export function pretendConnections(ai: AiProvider, connected: boolean): Connections {
  const list = [noCredits, ...signedOut, installed].map((info) => ({ ...info }));
  const change = (id: string, to: Partial<ConnectionInfo>) => { Object.assign(list.find((c) => c.id === id)!, to); };
  const signIn = (id: string) => change(id, { ready: true, waiting: false, detail: "student@example.org", models: [{ id: "large", name: "Large" }, { id: "small", name: "Small and quick" }] });
  if (connected) signIn("chatgpt");
  return {
    list: async () => list.map((info) => ({ ...info })),
    connect: async (id, key) => {
      if (key === "bad") throw new SnowError("The company didn't accept this key. Check that you copied all of it.", "auth");
      if (key) { change(id, { ready: true, detail: `Key ending in ${key.slice(-4)}` }); return {}; }
      change(id, { waiting: true, detail: "Finish signing in on the page that opened" });
      setTimeout(() => signIn(id), SIGN_IN_MS);
      return { url: "about:blank" };
    },
    disconnect: async (id) => { change(id, { ready: false, waiting: false, detail: "Not signed in", models: [] }); },
    buy: async (id, pack) => {
      const credits = noCredits.credits!, left = (list.find((c) => c.id === id)!.credits?.left ?? 0) + Number(pack);
      setTimeout(() => change(id, { ready: true, detail: `${left.toLocaleString("en-GB")} credits left`, credits: { ...credits, left } }), PAY_MS);
      return { url: "about:blank" };
    },
    creditsCode: async () => ({ code: "SNOW-7K2M-Q9XD-0RTV-W3HP-B8NC-5YJE-F6AG-4ZS1" }),
    open: async (id) => {
      // The samples are prepared before anything is picked.
      if (id !== PREVIEW && !list.some((c) => c.id === id && c.ready)) throw new SnowError("Connect an AI on the Your AI page first.", "auth");
      return ai;
    },
  };
}
