import { existsSync } from "node:fs";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import type { TextRequest } from "@snow/core";
import { copilotConnection, type CopilotOptions } from "../src/connections/copilot/index.ts";
import { installedByNpm } from "../src/connections/copilot/program.ts";
import { authority, breaksOff, FakeGitHub, model, refuses, says, TOKEN } from "./fake-github.ts";
import { MemorySecrets } from "./memory-secrets.ts";
import { serveProgram } from "./program-package.ts";

/** These run GitHub's real program against a GitHub of our own. npm has no such program for a few systems, and starting it takes a second or more on a slow computer. */
describe.skipIf(!installedByNpm())("GitHub Copilot", { timeout: 30_000 }, () => {
  let folder: string, github: FakeGitHub, secrets: MemorySecrets, copilot: ReturnType<typeof copilotConnection>;
  const connection = (options: Partial<CopilotOptions> = {}) => copilotConnection({ secrets, data: folder, env: { HTTPS_PROXY: github.address, SSL_CERT_FILE: join(folder, "authority.pem"), GH_TOKEN: "gho_someone_elses", GITHUB_TOKEN: "gho_someone_elses" }, ...options });
  const open = async () => {
    folder = await mkdtemp(join(tmpdir(), "snow-copilot-"));
    await writeFile(join(folder, "authority.pem"), authority);
    github = await new FakeGitHub().start();
    github.models = [model("gpt-big", "GPT Big", { vision: true, reasoning_effort: ["low", "high"] }), model("gpt-small", "GPT Small", { tokens: 2_000 }), model("gpt-off", "Off", { more: { policy: { state: "disabled", terms: "" } } })];
    secrets = new MemorySecrets();
    copilot = connection();
  };
  const shut = async () => {
    await copilot.close!();
    github.stop();
    await rm(folder, { recursive: true, force: true });
  };
  const signIn = async () => {
    const page = await github.browse((await copilot.connect()).url!);
    await vi.waitFor(async () => expect((await copilot.info()).waiting).toBe(false), 5_000);
    return page;
  };
  /** The text of every file that GitHub's program has kept. */
  const kept = async () => {
    const files = await readdir(join(folder, "copilot"), { recursive: true, withFileTypes: true });
    return (await Promise.all(files.filter((f) => f.isFile()).map((f) => readFile(join(f.parentPath, f.name), "utf8")))).join("\n");
  };

  const ask = async (request: Partial<TextRequest> = {}, name?: string) => (await copilot.open(name)).text({ system: "Be brief", prompt: "Hi", ...request });

  describe("signing in", () => {
    beforeEach(open);
    afterEach(shut);

    it("signs in from the browser and lists the models of the plan", async () => {
      expect(await copilot.info()).toMatchObject({ ready: false, waiting: false, detail: "Not signed in", models: [] });
      const { url } = await copilot.connect();
      expect(await copilot.info()).toMatchObject({ ready: false, waiting: true });
      await github.browse(url!);
      const signedIn = { ready: true, waiting: false, detail: "Signed in as sam-student", models: [{ id: "gpt-big", name: "GPT Big" }, { id: "gpt-small", name: "GPT Small" }] };
      await vi.waitFor(async () => expect(await copilot.info()).toMatchObject(signedIn), 5_000);
      // A new start of Snow Study reads the same sign-in.
      await copilot.close!();
      copilot = connection();
      expect(await copilot.info()).toMatchObject(signedIn);
      expect(JSON.stringify([...secrets.values, await copilot.info()])).not.toContain("gho_");
    });
    it("downloads GitHub's program first when it isn't here, and keeps the sign-in when only the program is missing", async () => {
      const path = installedByNpm()!, names = [basename(path), "runtime.node"];
      const npm = await serveProgram(Object.fromEntries(await Promise.all(names.map(async (name) => [name, await readFile(join(dirname(path), name))] as const))));
      const options = { data: join(folder, "data"), program: npm.source, npm: null };
      try {
        copilot = connection(options);
        expect((await copilot.info()).about).toContain("It downloads that program from GitHub");
        const page = copilot.connect();
        await vi.waitFor(async () => expect((await copilot.info()).fetching).toBeGreaterThan(0), 5_000);
        await github.browse((await page).url!);
        const signedIn = { ready: true, detail: "Signed in as sam-student" };
        await vi.waitFor(async () => expect(await copilot.info()).toMatchObject(signedIn), 5_000);
        await copilot.close!();
        await rm(join(folder, "copilot-program"), { recursive: true });
        copilot = connection(options);
        expect(await copilot.info()).toMatchObject({ ready: false, detail: expect.stringContaining("needs GitHub's Copilot program again") as string });
        expect(await copilot.connect()).toEqual({});
        expect(await copilot.info()).toMatchObject(signedIn);
        await copilot.disconnect();
        expect(await readdir(folder)).not.toContain("copilot-program");
      } finally { npm.close(); }
    });
    it("opens the same page when the button is pressed twice, and turns away a reply with the wrong state", async () => {
      const [first, second] = await Promise.all([copilot.connect(), copilot.connect()]);
      expect(second).toEqual(first);
      const forged = new URL(first.url!);
      forged.searchParams.set("state", "guess");
      await github.browse(forged.href);
      expect(await copilot.info()).toMatchObject({ ready: false, waiting: true });
      await signIn();
      expect(await copilot.info()).toMatchObject({ ready: true });
    });
    it("stops waiting after a while, when the student cancels in Snow Study, and when Snow Study closes", async () => {
      const listening = (url: string) => fetch(new URL(url).searchParams.get("redirect_uri")!).then(() => true, () => false);
      copilot = connection({ waitMs: 30 });
      const late = (await copilot.connect()).url!;
      await vi.waitFor(async () => expect(await copilot.info()).toMatchObject({ waiting: false, detail: expect.stringContaining("wasn't finished in time") }), 5_000);
      copilot = connection();
      const cancelled = (await copilot.connect()).url!;
      await copilot.disconnect();
      expect(await copilot.info()).toMatchObject({ waiting: false, detail: "Not signed in" });
      const closed = (await copilot.connect()).url!;
      await copilot.close!();
      for (const url of [late, cancelled, closed]) expect(await listening(url)).toBe(false);
    });
    it.each([
      ["the student says no", () => { github.student = "cancels"; }],
      ["the code has run out", () => { github.student = "takes too long"; }],
      ["the account has no Copilot", () => { github.account = { status: 403, body: { message: "PRIVATE" } }; }],
      ["GitHub can't be reached", () => { github.down = true; }],
    ])("connects nothing when %s, says so, and lets the student try again", async (_what, spoil) => {
      const { student, account } = github;
      spoil();
      await signIn();
      const info = await copilot.info();
      expect(info).toMatchObject({ ready: false, detail: expect.stringContaining("nothing was connected") });
      expect(JSON.stringify(info)).not.toContain("PRIVATE");
      expect([secrets.values.size, existsSync(join(folder, "copilot"))]).toEqual([0, false]);
      Object.assign(github, { student, account, down: false });
      await signIn();
      expect(await copilot.info()).toMatchObject({ ready: true });
    });
    it("deletes the sign-in from this computer when the student signs out", async () => {
      await signIn();
      expect(await kept()).toContain(TOKEN);
      const provider = await copilot.open();
      await copilot.disconnect();
      expect(await copilot.info()).toMatchObject({ ready: false, models: [], detail: expect.stringContaining("Signed out") });
      // Work that was under way mustn't start GitHub's program again.
      await expect(provider.text({ system: "", prompt: "Hi" })).rejects.toMatchObject({ kind: "auth" });
      await expect(copilot.open()).rejects.toMatchObject({ kind: "auth" });
      expect([secrets.values.size, existsSync(join(folder, "copilot"))]).toEqual([0, false]);
    });
    it("asks to sign in again when GitHub has ended the sign-in", async () => {
      await signIn();
      const provider = await copilot.open();
      github.revoked = true;
      const refused = { kind: "auth", message: expect.stringContaining("Sign in again") };
      await Promise.all([1, 2, 3].map(() => expect(provider.text({ system: "", prompt: "Hi" })).rejects.toMatchObject(refused)));
      expect(await copilot.info()).toMatchObject({ ready: false, detail: expect.stringContaining("GitHub ended your sign-in") });
      github.revoked = false;
      await signIn();
      expect(await ask()).toBe("Hello");
      // This time it happens while Snow Study is closed.
      await copilot.close!();
      await rm(join(folder, "copilot/cache"), { recursive: true });
      github.revoked = true;
      copilot = connection();
      expect(await copilot.info()).toMatchObject({ ready: false, detail: expect.stringContaining("GitHub ended your sign-in") });
    });
    it("keeps the sign-in while GitHub can't be reached", async () => {
      await signIn();
      await copilot.close!();
      copilot = connection();
      github.down = true;
      await vi.waitFor(async () => expect(await copilot.info()).toMatchObject({ ready: true, detail: expect.stringContaining("isn't answering"), models: [] }), 15_000);
      await expect(ask()).rejects.toMatchObject({ kind: "unavailable" });
      github.down = false;
      await vi.waitFor(async () => expect(await copilot.info()).toMatchObject({ ready: true, detail: "Signed in as sam-student" }), 15_000);
      expect(await ask()).toBe("Hello");
    }, 40_000);
    it("works with a free plan, where GitHub picks the model", async () => {
      github.auto = true;
      github.models = [model("gpt-picked", "GPT Picked", { vision: true, more: { model_picker_enabled: false } })];
      await signIn();
      expect((await copilot.info()).models).toEqual([{ id: "auto", name: "Auto" }]);
      expect(await ask({ images: [{ mediaType: "image/png", data: PIXEL }] })).toBe("Hello");
      expect(github.chats[0]).toMatchObject({ model: "gpt-picked" });
    });
  });

  describe("asking", () => {
    const printed = vi.spyOn(process.stderr, "write");
    beforeAll(async () => { await open(); await signIn(); });
    afterAll(shut);
    beforeEach(() => { github.chats.length = 0; github.replies = [says("Hello")]; });

    it("sends exactly what Snow Study asks, without tools, and keeps no conversation", async () => {
      github.replies = [says("One two three")];
      const heard: string[] = [];
      expect(await ask({ material: "PRIVATE NOTES", onText: (chunk) => heard.push(chunk) })).toBe("One two three");
      expect(heard).toEqual(["One ", "two ", "three"]);
      const [{ model: used, messages, tools }] = github.chats as [typeof github.chats[0]];
      expect({ used, messages, tools }).toEqual({ used: "gpt-big", messages: [{ role: "system", content: "PRIVATE NOTES\n\nBe brief" }, { role: "user", content: "Hi" }], tools: undefined });
      expect(await kept()).not.toContain("PRIVATE NOTES");
    });
    it("uses the model and the effort that are asked for, and leaves an effort the model doesn't have to GitHub's program", async () => {
      await ask({ effort: "low" }, "gpt-big");
      await ask({ effort: "medium" }, "gpt-big");
      await ask({ effort: "low" }, "gpt-small");
      expect(github.chats.map((c) => [c.model, c.reasoning_effort])).toEqual([["gpt-big", "low"], ["gpt-big", "high"], ["gpt-small", "low"]]);
      await expect(ask({}, "gpt-off")).rejects.toMatchObject({ kind: "missing" });
    });
    it("shows a picture to a model that can see, and says so when a model can't", async () => {
      const images = [{ mediaType: "image/png" as const, data: PIXEL }];
      await ask({ images });
      expect(github.chats[0]!.messages[1]!.content).toEqual(expect.arrayContaining([{ type: "text", text: "Hi" }, { type: "image_url", image_url: { url: `data:image/png;base64,${Buffer.from(PIXEL).toString("base64")}` } }]));
      await expect(ask({ images }, "gpt-small")).rejects.toMatchObject({ kind: "refused", message: expect.stringContaining("can't look at pictures") });
      await expect(ask({ web: true })).rejects.toMatchObject({ kind: "unavailable" });
      expect(github.chats).toHaveLength(1);
    });
    it("gets a reply in the right shape, and asks once more when it isn't", async () => {
      github.replies = [says("Here you are: {\"marks\": \"two\"}"), says("```json\n{\"marks\": 2}\n```")];
      expect(await (await copilot.open()).generate({ system: "", prompt: "Mark this", schema: z.object({ marks: z.number() }) })).toEqual({ marks: 2 });
      expect(github.chats).toHaveLength(2);
    });
    it("joins a long reply that arrives in pieces, and gives up on one that never ends", async () => {
      github.replies = [says("One two ", "length"), says("three four")];
      expect(await ask()).toBe("One two three four");
      github.replies = [says("One ", "length")];
      await expect(ask()).rejects.toMatchObject({ kind: "output" });
    });
    it("asks again by itself when the connection is lost in the middle", async () => {
      github.replies = [breaksOff, says("One two three")];
      expect(await ask()).toBe("One two three");
    });
    it.each([
      ["the allowance is used up", refuses(402, "quota_exceeded"), "limit", "allowance"],
      ["there are too many requests", refuses(429, "user_model_rate_limited"), "limit", "Wait a minute"],
      ["the account may not", refuses(403, "forbidden"), "auth", "Check your plan"],
      ["the reply is held back", says("", "content_filter"), "refused", "declined"],
      ["something else is wrong", refuses(400, "PRIVATE"), "unavailable", "isn't answering"],
    ])("explains that %s", async (_what, reply, kind, words) => {
      github.replies = [reply];
      await expect(ask()).rejects.toMatchObject({ kind, message: expect.stringContaining(words) });
      await expect(ask()).rejects.not.toMatchObject({ message: expect.stringContaining("PRIVATE") });
    });
    it.each(["material", "prompt"])("says when there is too much to read in the %s, and sends none of it", async (part) => {
      await expect(ask({ [part]: "word ".repeat(3_000) }, "gpt-small")).rejects.toMatchObject({ kind: "invalid", message: expect.stringContaining("too much material") });
      expect(github.chats).toHaveLength(0);
    });
    it("answers several requests at once without mixing them up", async () => {
      github.replies = [1, 2, 3, 4].map(() => (response) => setTimeout(() => says("Hello")(response), 50));
      const prompts = ["A", "B", "C", "D"];
      await Promise.all(prompts.map((prompt) => ask({ prompt })));
      expect(github.chats.map((c) => c.messages.at(-1)!.content).sort()).toEqual(prompts);
      expect(github.chats.every((c) => c.messages.length === 2)).toBe(true);
    });
    it("talks to nobody but GitHub, as nobody but the student, and prints nothing", () => {
      expect([...github.hosts].sort()).toEqual(["api.github.com", "api.individual.githubcopilot.com", "github.com"]);
      expect([...github.tokens]).toEqual([TOKEN]);
      expect(printed).not.toHaveBeenCalled();
    });
  });
});

const PIXEL = Uint8Array.from(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64"));
