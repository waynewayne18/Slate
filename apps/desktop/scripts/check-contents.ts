import { readdir, readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { basename, join, relative } from "node:path";
import { extractFile, listPackage } from "@electron/asar";
import { repository } from "./paths.ts";

/** Study material, settings, keys, sources and source maps, wherever they turn up. */
const PRIVATE_NAME = /(^|[\\/])(data|\.git|node_modules|src|test)([\\/]|$)|(^|[\\/])(\.env.*|\.npmrc|secrets\b.*)$|\.(map|tsx?|pem|p12|pfx|key|tsbuildinfo)$/i;

/** Real keys, not the "sk-ant-..." that a page shows as an example. */
const KEYS: Record<string, RegExp> = {
  "an Anthropic key": /sk-ant-[\w-]{20,}/, "an OpenAI key": /\bsk-(proj-)?[A-Za-z0-9]{40,}/, "a GitHub token": /\b(gh[pousr]_[A-Za-z0-9]{36}|github_pat_\w{50,})/,
  "an AWS key": /\bAKIA[A-Z0-9]{16}\b/, "a sign-in token": /\beyJ[\w-]{20,}\.eyJ[\w-]{20,}\./, "a private key": /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\\nr]+[A-Za-z0-9+/=]{40}/,
  "a source map": /sourceMappingURL=/,
};

interface Text { name: string; text: string }

/** Refuses to go on if something in `folder` should have stayed on the computer that built it. */
export async function checkContents(folder: string, claudeCode: boolean): Promise<void> {
  const entries = await readdir(folder, { recursive: true, withFileTypes: true });
  const names = entries.map((entry) => relative(folder, join(entry.parentPath, entry.name)));
  const archive = names.find((name) => basename(name) === "app.asar");
  if (!archive) throw new Error("There is no app.asar.");
  const inside = listPackage(join(folder, archive), { isPack: false }).map((name) => name.slice(1));
  const ours: Text[] = [
    ...inside.filter((name) => /\.(js|css|html|json|txt)$/.test(name)).map((name) => ({ name, text: extractFile(join(folder, archive), name).toString("utf8") })),
    ...(await Promise.all(names.filter((name) => /\.txt$/.test(name)).map(async (name) => ({ name, text: await readFile(join(folder, name), "utf8") })))),
  ];
  const problems = [
    ...[...names, ...inside].filter((name) => PRIVATE_NAME.test(name)).map((name) => `${name} is a private or unfinished file`),
    ...ours.flatMap((file) => secretsIn(file)),
    ...(claudeCode ? [] : ours.filter(({ name, text }) => name === "server-process.js" && text.includes("Claude Code")).map(({ name }) => `${name} has the Claude Code connection, which is only for a personal copy`)),
  ];
  if (problems.length) throw new Error(`This must not be passed on:\n- ${problems.join("\n- ")}`);
}

/** What one text file gives away. The text itself is never printed, because a build's output can be public. */
export function secretsIn({ name, text }: Text): string[] {
  const found = Object.entries(KEYS).filter(([, pattern]) => pattern.test(text)).map(([what]) => `${name} holds ${what}`);
  const places = [repository, ...(homedir().split(/[\\/]/).length > 2 ? [homedir()] : [])].flatMap((path) => [path, path.replaceAll("\\", "\\\\")]);
  if (places.some((path) => text.includes(path))) found.push(`${name} names a folder on this computer`);
  for (const [variable, value] of Object.entries(process.env)) if (/token|secret|password|key/i.test(variable) && value && value.length >= 12 && text.includes(value)) found.push(`${name} holds the value of ${variable}`);
  return found;
}
