import { expect, it } from "vitest";
import { isNewer } from "@slate/core";

it("compares versions number by number", () => {
  const pairs: [string, string, boolean][] = [["0.2.0", "0.1.9", true], ["0.10.0", "0.9.0", true], ["1.0", "0.9.9", true], ["0.1.0", "0.1.0", false], ["0.1", "0.1.0", false], ["0.9.0", "0.10.0", false], ["0.1.0.1", "0.1.0", true]];
  for (const [a, b, newer] of pairs) expect(isNewer(a, b), `${a} after ${b}`).toBe(newer);
});
