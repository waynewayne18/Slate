import { SnowError, type Credits } from "@snow/shared";
import type { Connection, Secrets } from "../connection.ts";
import { within } from "../within.ts";
import { CreditsApi, type Shop } from "./api.ts";
import { newCode, readCode } from "./code.ts";
import { CreditsAi } from "./provider.ts";

const id = "snow-credits";
/** Settings asks for `info` often, so a slow answer mustn't hold it up. */
const WAIT_MS = 3_000;
/** What is on sale seldom changes. */
const SHOP_LASTS_MS = 10 * 60_000;

export interface CreditsOptions { secrets: Secrets; /** Its address, such as https://credits.example.org. */ server: string; /** The rest is for tests. */ fetch?: typeof fetch; retryMs?: readonly number[]; waitMs?: number }

/** Reaches an AI that the student pays for with credits, bought in Snow Study. Their server is a project of its own: see docs/adr/007. */
export function creditsConnection({ secrets, server, fetch = globalThis.fetch, retryMs = [1_000, 4_000, 15_000], waitMs = WAIT_MS }: CreditsOptions): Connection {
  const api = new CreditsApi({ server: safe(server), retryMs, fetch });
  let shop: { now: Shop; until: number } | undefined, left = 0;
  const onSale = async (code?: string) => {
    if (!shop || Date.now() > shop.until) shop = { now: await api.shop(code), until: Date.now() + SHOP_LASTS_MS };
    return shop.now;
  };
  const look = async (): Promise<Credits> => {
    const code = await secrets.get(id), [{ live, perThousandWords, products }, account] = await Promise.all([onSale(code), code ? api.account(code) : { credits: 0 }]);
    left = account.credits;
    return { left, perThousandWords, pretend: !live, packs: products.filter((product) => product.credits).map(({ id, name, pence }) => ({ id, name, pence })) };
  };
  return {
    id,
    async info() {
      const credits = await within(waitMs, look().catch(() => undefined));
      return {
        id, name: "Snow Study credits", setup: "credits", ready: left > 0, models: [], ...(credits ? { credits } : {}),
        about: "Pay as you go without an account anywhere else. What you study goes through Snow Study's server to Anthropic's AI. The server doesn't keep it.",
        detail: !credits ? "Snow Study credits can't be reached at the moment." : left > 0 ? `${left.toLocaleString("en-GB", { maximumFractionDigits: 0 })} credits left` : "No credits yet",
      };
    },
    /** Takes over the credits of another computer. */
    async connect(pasted = "") {
      const code = readCode(pasted), own = await secrets.get(id);
      if (own && own !== code && (await api.account(own)).credits > 0) throw new SnowError("This computer has credits already. Use those first, or copy their code and remove them from this computer.", "conflict");
      ({ credits: left } = await api.account(code));
      if (!left) throw new SnowError("There are no credits on that code. Check that you copied all of it.", "invalid");
      await secrets.set(id, code);
      shop = undefined;
      return {};
    },
    /** The credits stay on the code. The screens only offer this to a student who has seen it. */
    async disconnect() { left = 0; await secrets.set(id, undefined); },
    async open() {
      const code = await secrets.get(id);
      if (!code) throw new SnowError("Buy credits on the Your AI page first.", "auth");
      return new CreditsAi(api, code);
    },
    async buy(pack) {
      // Kept before anything is paid, so that credits can't end up on a code that nobody has.
      const code = (await secrets.get(id)) ?? newCode();
      await secrets.set(id, code);
      return api.checkout(code, pack);
    },
    async creditsCode() {
      const code = await secrets.get(id);
      if (!code) throw new SnowError("You get a code with your first credits.", "missing");
      return { code };
    },
  };
}

/** The code goes along with every request, so nobody on the way may read it. */
function safe(server: string): string {
  const { protocol, hostname, origin } = new URL(server);
  if (protocol !== "https:" && !["localhost", "127.0.0.1"].includes(hostname)) throw new Error("The credits server needs an address that starts with https.");
  return origin;
}
