import { randomBytes } from "node:crypto";
import { SnowError } from "@snow/shared";

/** Letters and digits that nobody mixes up. There is no I, L, O or U. */
const LETTERS = "0123456789ABCDEFGHJKMNPQRSTVWXYZ", LENGTH = 32;
const write = (plain: string) => `SNOW-${plain.match(/.{4}/g)!.join("-")}`;

/** A new code, such as SNOW-7K2M-… It is all there is to an account: whoever has it has the credits. It is far too long to guess. */
export const newCode = () => write([...randomBytes(LENGTH)].map((byte) => LETTERS[byte % LETTERS.length]).join(""));

/** Puts a pasted code in its usual form. */
export function readCode(pasted: string): string {
  const plain = pasted.toUpperCase().replace(/[\s-]/g, "").replace(/^SNOW/, "");
  if (plain.length !== LENGTH || [...plain].some((letter) => !LETTERS.includes(letter))) throw new SnowError("That isn't a whole credits code. It starts with SNOW and has 32 more letters and digits.", "invalid");
  return write(plain);
}
