import { spawn } from "node:child_process";
import electron from "electron";
import { build } from "./build.ts";
import { appFolder } from "./paths.ts";

/** Opens the app straight from the source. Add --claude-code to include your own Claude Code. Anything else is passed to Electron. */
const [, , ...options] = process.argv;
await build({ claudeCode: options.includes("--claude-code") });
spawn(electron as unknown as string, [appFolder, ...options.filter((option) => option !== "--claude-code")], { stdio: "inherit" }).on("exit", (code) => process.exit(code ?? 0));
