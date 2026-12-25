import { expect, it } from "vitest";
import { timeLeft } from "../src/app/time-left.ts";

it("says how long is left in whole minutes", () => {
  expect([0, 1, 60, 61, 600].map(timeLeft)).toEqual(["Nearly ready", "About a minute left", "About a minute left", "About 2 minutes left", "About 10 minutes left"]);
});
