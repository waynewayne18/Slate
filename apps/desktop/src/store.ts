import { createHash } from "node:crypto";
import { cp, rename, rm, stat } from "node:fs/promises";
import { join } from "node:path";

/** What Snow Study is called in the Microsoft Store. These come from Partner Center, under Product identity, and aren't secret. The Store refuses a package where they differ. */
export const STORE = {
  /** The name that is reserved there. */
  title: "Snow Study",
  name: "WayneMT.SnowStudy",
  publisher: "CN=20ADCBEB-5747-4821-B4B9-838102535A3E",
  publisherName: "WayneMT",
} as const;

const DIGITS = "0123456789abcdefghjkmnpqrstvwxyz";
/** The name Windows gives to an app's own folder: its name, and 13 letters made from its publisher. */
export function familyName({ name, publisher }: { name: string; publisher: string }): string {
  const bits = [...createHash("sha256").update(publisher, "utf16le").digest().subarray(0, 8)].map((byte) => byte.toString(2).padStart(8, "0")).join("") + "0";
  return `${name}_${bits.match(/.{5}/g)!.map((five) => DIGITS[parseInt(five, 2)]).join("")}`;
}

/**
 * Where a copy from the Store keeps the student's work. Windows quietly moves what such an app writes to the usual place,
 * and then the File Explorer can't find it. It leaves this folder alone.
 */
export const storeData = (localAppData: string) => join(localAppData, "Packages", familyName(STORE), "LocalState", "data");

/** Brings along the work from a copy that was downloaded as a zip, the first time. That copy keeps its own. */
export async function bringWork(from: string, to: string): Promise<void> {
  const exists = (path: string) => stat(path).then(() => true, () => false);
  if (await exists(to) || !(await exists(from))) return;
  // Under another name until all of it is there, in case Snow Study is closed halfway.
  const part = `${to}.part`;
  await rm(part, { recursive: true, force: true });
  await cp(from, part, { recursive: true });
  await rename(part, to);
}
