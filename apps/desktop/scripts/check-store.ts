import { execFileSync, spawn } from "node:child_process";
import { copyFile, mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import type { About, TopicSummary } from "@snow/shared";
import { familyName, STORE, storeData } from "../src/store.ts";
import { EARLIER_NAME } from "../src/user-folder.ts";
import { storePackage } from "./paths.ts";
import { ask, firstScreen } from "./snow-page.ts";
import { windowsKit } from "./windows-kit.ts";

/**
 * Installs the package for the Microsoft Store the way the Store does, opens it, and checks that it finds the work of an earlier zip,
 * saves where the File Explorer can see it, and leaves updates to the Store. The Store signs the real one, so here a copy gets a certificate made for the occasion.
 * It changes what this computer trusts, so it only runs on GitHub's.
 */
if (process.platform !== "win32" || !process.env.CI) throw new Error("This check is for a Windows computer at GitHub.");
const PORT = 9333, PASSWORD = "only-for-this-check";
const roaming = process.env.APPDATA ?? join(homedir(), "AppData", "Roaming"), local = process.env.LOCALAPPDATA ?? join(homedir(), "AppData", "Local");
const data = storeData(local), earlier = join(roaming, EARLIER_NAME, "data", "topics", "earlier"), picture = storePackage.replace(/msix$/, "png");
// GitHub's newer PowerShell leaves its own modules in this setting, and then this older one can't load those for certificates.
const { PSModulePath: _, ...env } = process.env;
const options = (code: string) => ["-NoProfile", "-Command", `$ErrorActionPreference = "Stop"; ${code}`], timeout = 180_000;
const powershell = (code: string) => execFileSync("powershell.exe", options(code), { encoding: "utf8", env, timeout }).trim();

const folder = await mkdtemp(join(tmpdir(), "snow-store-")), copy = join(folder, "copy.msix"), certificate = join(folder, "check.pfx");
try {
  await mkdir(earlier, { recursive: true });
  await writeFile(join(earlier, "topic.json"), JSON.stringify({ id: "earlier", name: "Earlier", createdAt: new Date().toISOString() }));
  await copyFile(storePackage, copy);
  powershell(`$made = New-SelfSignedCertificate -Type Custom -Subject '${STORE.publisher}' -KeyUsage DigitalSignature -CertStoreLocation Cert:\\CurrentUser\\My -TextExtension @('2.5.29.37={text}1.3.6.1.5.5.7.3.3', '2.5.29.19={text}');
    $word = ConvertTo-SecureString '${PASSWORD}' -AsPlainText -Force; Export-PfxCertificate -Cert $made -FilePath '${certificate}' -Password $word | Out-Null;
    Import-PfxCertificate -FilePath '${certificate}' -CertStoreLocation Cert:\\LocalMachine\\TrustedPeople -Password $word | Out-Null`);
  windowsKit("signtool.exe", "sign", "/fd", "SHA256", "/f", certificate, "/p", PASSWORD, copy);
  powershell(`Add-AppxPackage -Path '${copy}'`);
  const family = powershell(`(Get-AppxPackage -Name '${STORE.name}').PackageFamilyName`);
  if (family !== familyName(STORE)) throw new Error(`Windows calls it ${family}, and Snow Study thinks ${familyName(STORE)}.`);

  console.log(`Installed as ${family}`);
  const place = powershell(`(Get-AppxPackage -Name '${STORE.name}').InstallLocation`);
  // This command lasts as long as Snow Study does, so nothing waits for it.
  const start = spawn("powershell.exe", options(`Invoke-CommandInDesktopPackage -PackageFamilyName '${family}' -AppId 'SnowStudy' -Command '${join(place, "Snow Study.exe")}' -Args '--remote-debugging-port=${PORT}' -PreventBreakaway`), { stdio: "inherit", env });
  start.unref();
  const page = await firstScreen(`http://127.0.0.1:${PORT}`).catch((error: unknown) => {
    console.log(powershell("Get-Process 'Snow Study' -ErrorAction SilentlyContinue | Format-Table Id, StartTime, MainWindowTitle, Path | Out-String -Width 300"));
    console.log(powershell("Get-WinEvent -MaxEvents 15 -LogName 'Microsoft-Windows-AppModel-Runtime/Admin' -ErrorAction SilentlyContinue | Format-List TimeCreated, Message | Out-String -Width 300"));
    throw error;
  });
  const about = await page.run<About>(ask("GET", "/about"));
  if (!about.store) throw new Error("Snow Study doesn't know that it came from the Store.");
  await page.run(ask("POST", "/topics", JSON.stringify({ name: "Check" })));
  const topics = await page.run<TopicSummary[]>(ask("GET", "/topics")), names = topics.map(({ name }) => name).join();
  if (names !== "Check,Earlier") throw new Error(`The topics are ${names}, not Check and Earlier.`);
  // Read from outside the app, as the File Explorer does.
  const seen = await readdir(join(data, "topics"));
  if (!seen.includes("check")) throw new Error(`Only ${seen.join(", ") || "nothing"} can be seen in ${data}.`);
  const { url } = await page.run<{ url: string }>(ask("POST", "/connections/copilot/connect"));
  if (!url.startsWith("https://github.com/")) throw new Error(`Signing in to Copilot would open ${url}.`);
  await page.run(ask("POST", "/connections/copilot/disconnect"));
  await writeFile(picture, Buffer.from(await page.photograph(), "base64"));
  await page.run("window.close()").catch(() => undefined);
  console.log(`Snow Study ${about.version} was installed as ${family}, found the earlier topic, saved a new one where it can be seen, and started GitHub's program`);
} finally {
  await rm(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 });
}
