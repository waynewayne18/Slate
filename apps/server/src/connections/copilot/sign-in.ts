import type { CopilotClient } from "@microsoft/copilot-sdk";
import { SnowError } from "@snow/shared";
import type { SignIn } from "../sign-ins.ts";

/**
 * Signs in with the runtime's own registration at GitHub, so Snow Study needs none:
 * https://docs.github.com/en/copilot/how-tos/copilot-sdk/auth/authenticate
 * The runtime waits for the browser to come back, checks the reply and keeps the token itself.
 */
export async function startSignIn({ rpc: { account: { authenticate } } }: CopilotClient, save: (login: string) => Promise<void>): Promise<SignIn> {
  const { flowId } = await authenticate.begin({ kind: "gitHub", method: "web" });
  const page = await authenticate.advance({ flowId });
  if (page.kind !== "open-url") throw new Error("GitHub gave no page to open.");
  const { promise: cancelled, reject } = Promise.withResolvers<never>();
  const finish = async () => {
    const end = await Promise.race([authenticate.advance({ flowId }), cancelled]);
    if (end.kind !== "completed") throw new Error("Nobody was signed in.");
    await save(end.account.login);
  };
  return { url: page.url, finished: finish(), cancel: (why) => reject(new SnowError(why, "auth")) };
}
