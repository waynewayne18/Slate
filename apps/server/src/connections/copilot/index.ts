import { dirname, join } from "node:path";
import { SnowError } from "@snow/shared";
import type { Connection, Secrets } from "../connection.ts";
import { SignIns } from "../sign-ins.ts";
import { within } from "../within.ts";
import { CopilotProvider, SignedOut, unanswered, type Converse, type CopilotModel } from "./provider.ts";
import { CopilotProgram, installedByNpm, type ProgramPackage } from "./program.ts";
import { Runtime } from "./runtime.ts";
import { startSignIn } from "./sign-in.ts";

/** Whose sign-in it is. The runtime keeps the token itself, in its own folder. */
const LOGIN = "copilot";
const MODELS_LAST_MS = 10 * 60_000;
/** The app asks for `info` often, so a slow answer from GitHub mustn't hold it up. */
const INFO_WAIT_MS = 3_000;
/** What npm sends for the largest system, in words. */
const SIZE = "120 MB";

export interface CopilotOptions {
  secrets: Secrets;
  /** The full path of the data folder. */
  data: string;
  /** Where GitHub's program can be fetched. Without it, only the one that npm installed is used. */
  program?: ProgramPackage | undefined;
  /** The rest is for tests. */
  npm?: string | null;
  env?: NodeJS.ProcessEnv;
  waitMs?: number;
}

/** What the student may use at the moment, or why they can't. */
interface Access { models: CopilotModel[]; trouble?: SnowError; until: number }
const none = (trouble: SnowError): Access => ({ models: [], trouble, until: 0 });

/** The student's own GitHub Copilot plan, through the SDK that GitHub makes for other apps: https://docs.github.com/en/copilot/how-tos/copilot-sdk */
export function copilotConnection({ secrets, data, program: source, env = process.env, waitMs = 10 * 60_000, npm = installedByNpm() }: CopilotOptions): Connection & { readonly available: boolean } {
  // Beside the student's work, so that a copy of their folder doesn't have to carry it.
  const program = new CopilotProgram(join(dirname(data), "copilot-program"), source, npm);
  const runtime = new Runtime(program, join(data, "copilot"), env);
  let access: Access = none(new SignedOut());
  let looking: Promise<Access> | undefined;

  const login = () => secrets.get(LOGIN);
  const forget = async () => {
    await secrets.set(LOGIN, undefined);
    access = none(new SignedOut());
    await runtime.clear();
  };
  const ended = async () => {
    if (!(await login())) return;
    await forget();
    signIns.note = "GitHub ended your sign-in. Sign in again to carry on.";
  };

  const look = async (): Promise<Access> => {
    if (!(await login())) return none(new SignedOut());
    const { rpc } = await runtime.use();
    const [account] = await rpc.account.list();
    if (!account || account.health === "error") { await ended(); return none(new SignedOut()); }
    if (account.health === "unavailable") return none(new SnowError("This GitHub account can't use Copilot. Turn it on at github.com/settings/copilot or sign out and use another account.", "auth"));
    if (account.health === "warning") return none(unanswered());
    const models = (await rpc.models.list({})).models.filter(({ policy }) => !policy || policy.state === "enabled");
    return models.length ? { models, until: Date.now() + MODELS_LAST_MS } : none(new SnowError("GitHub lists no models for your Copilot plan. Check it at github.com/settings/copilot.", "auth"));
  };
  /** Trouble isn't kept, because it may have passed. */
  const currentAccess = async () => {
    if (Date.now() < access.until) return access;
    looking ??= look().catch((error: unknown) => none(error instanceof SnowError ? error : unanswered()))
      .then((found) => (access = found)).finally(() => { looking = undefined; });
    return looking;
  };

  const converse: Converse = async (options, talk) => {
    if (!(await login())) throw new SignedOut();
    try { return await runtime.converse(options, talk); }
    catch (error) {
      if (error instanceof SignedOut) await ended();
      // Signing out stops the program, and everything that was waiting for it fails.
      if (!(await login())) throw new SignedOut();
      // What the runtime says about other faults can quote GitHub's servers, so it isn't passed on.
      throw error instanceof SnowError ? error : unanswered();
    }
  };

  const signIns = new SignIns(async () => {
    const failed = async (error: unknown): Promise<never> => {
      await forget();
      throw error instanceof SnowError ? error : new SnowError("GitHub didn't finish the sign-in so nothing was connected. Check at github.com/settings/copilot that you have Copilot, then try again.", "auth");
    };
    await forget();
    try {
      const signIn = await startSignIn(await runtime.use(), async (name) => {
        // The runtime uses a new sign-in only after a fresh start.
        await runtime.stop();
        await secrets.set(LOGIN, name);
      });
      return { ...signIn, finished: signIn.finished.catch(failed) };
    } catch (error) { return failed(error); }
  }, waitMs);

  return {
    id: "copilot",
    get available() { return program.available; },
    info: async () => {
      const { share: fetching } = program, { waiting } = signIns, { models, trouble } = (await within(INFO_WAIT_MS, currentAccess())) ?? access;
      // Looking can find that GitHub has ended the sign-in, so this comes after it.
      const name = await login().catch(() => undefined);
      return {
        id: "copilot", name: "GitHub Copilot", setup: "sign-in", ready: Boolean(name) && trouble?.kind !== "auth", waiting, ...(fetching === undefined ? {} : { fetching }),
        about: `Uses your GitHub Copilot plan, including the free ones. What Snow Study asks counts towards your monthly allowance, which is small on the free plans and GitHub may train AI on it unless you turn that off in your Copilot settings. GitHub's page asks you to let in GitHub Copilot CLI, the program Snow Study uses, with wide access to your account. Snow Study uses it only for Copilot and keeps the sign-in on this computer.${program.path ? "" : ` It downloads that program from GitHub when you continue, which is about ${SIZE}.`} Snow Study isn't made or endorsed by GitHub.`,
        plan: { name: "GitHub Copilot plan", usageUrl: "https://github.com/settings/copilot" },
        // https://docs.github.com/en/copilot/get-started/plans
        free: {
          gives: "A small allowance each month. Students can get GitHub's student plan for free as well.",
          steps: [{ label: "Make a GitHub account", url: "https://github.com/signup" }, { label: "Turn on Copilot Free", url: "https://github.com/copilot" }],
        },
        help: { label: "Get Copilot free as a student", url: "https://docs.github.com/en/copilot/how-tos/copilot-on-github/set-up-copilot/enable-copilot/set-up-for-students" },
        detail: fetching !== undefined ? "Downloading GitHub's program. Your browser opens when it's here." : waiting ? "Finish signing in on the page that opened in your browser. When it tells you to go back to your terminal, come back here."
          : name ? trouble?.message ?? `Signed in as ${name}`
          : signIns.note ?? "Not signed in",
        models: models.map(({ id, name: label }) => ({ id, name: label })),
      };
    },
    connect: async () => {
      if (!program.path) {
        const before = await login();
        await program.get();
        // Someone who was signed in only needed the program.
        if (before && !(await currentAccess()).trouble) return {};
      }
      return signIns.open();
    },
    disconnect: async () => {
      await program.stop();
      await signIns.stop();
      const name = await login();
      await forget();
      if (name) await program.remove();
      signIns.note = name && "Signed out on this computer. To take back the permission as well, remove GitHub Copilot CLI at github.com/settings/applications.";
    },
    open: async (id) => {
      const { models, trouble } = await currentAccess();
      if (trouble) throw trouble;
      const model = id ? models.find((m) => m.id === id) : models[0];
      if (!model) throw new SnowError("That model isn't on your Copilot plan any more. Choose another on the Your AI page.", "missing");
      return new CopilotProvider(converse, model);
    },
    close: async () => { await program.stop(); await signIns.stop(); await runtime.stop(); },
  };
}
