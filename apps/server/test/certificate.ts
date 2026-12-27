import { generateKeyPairSync, randomBytes, sign, type KeyObject } from "node:crypto";

/** What an HTTPS server needs, and the authority a program has to trust to accept it. All of it is made for one test run and kept in memory. */
export function certificateFor(...hosts: string[]): { key: string; cert: string; authority: string } {
  const ca = generateKeyPairSync("ec", { namedCurve: "P-256" }), server = generateKeyPairSync("ec", { namedCurve: "P-256" });
  const names = sequence(...hosts.map((host) => der(0x82, Buffer.from(host))));
  return {
    key: server.privateKey.export({ type: "pkcs8", format: "pem" }).toString(),
    // Its hosts, and that it is meant for a server. A Mac refuses one that doesn't say so.
    cert: certificate("Snow Study test server", server.publicKey, ca.privateKey, [extension("551d11", names), extension("551d25", sequence(oid("2b06010505070301")))]),
    authority: certificate("Snow Study test authority", ca.publicKey, ca.privateKey, [extension("551d13", sequence(der(0x01, Buffer.of(0xff))), true)]),
  };
}

/** Writes an X.509 certificate, which Node can read but not make. The numbers are the fixed codes of its format. */
function certificate(name: string, key: KeyObject, signer: KeyObject, extensions: Buffer[]): string {
  const DAY = 86_400_000, algorithm = sequence(oid("2a8648ce3d040302"));
  const body = sequence(
    der(0xa0, der(0x02, Buffer.of(2))), der(0x02, Buffer.concat([Buffer.of(1), randomBytes(8)])), algorithm,
    subject("Snow Study test authority"), sequence(time(Date.now() - DAY), time(Date.now() + DAY)), subject(name),
    key.export({ type: "spki", format: "der" }), der(0xa3, sequence(...extensions)),
  );
  const whole = sequence(body, algorithm, der(0x03, Buffer.of(0), sign("sha256", body, signer)));
  return `-----BEGIN CERTIFICATE-----\n${whole.toString("base64").match(/.{1,64}/g)!.join("\n")}\n-----END CERTIFICATE-----\n`;
}
const der = (tag: number, ...parts: Buffer[]): Buffer => {
  const content = Buffer.concat(parts), { length } = content;
  return Buffer.concat([Buffer.from(length < 128 ? [tag, length] : length < 256 ? [tag, 0x81, length] : [tag, 0x82, length >> 8, length & 255]), content]);
};
const sequence = (...parts: Buffer[]) => der(0x30, ...parts);
const oid = (code: string) => der(0x06, Buffer.from(code, "hex"));
const subject = (name: string) => sequence(der(0x31, sequence(oid("550403"), der(0x0c, Buffer.from(name)))));
const time = (at: number) => der(0x17, Buffer.from(`${new Date(at).toISOString().replace(/\D/g, "").slice(2, 14)}Z`));
const extension = (code: string, value: Buffer, critical = false) => sequence(oid(code), ...(critical ? [der(0x01, Buffer.of(0xff))] : []), der(0x04, value));
