import { zipEnding } from "@slate/server/src/updates/github.ts";
import { expect, it } from "vitest";
import { zipFor } from "../scripts/paths.ts";

it("names the zips the way that a copy looking for a new version expects", () => {
  for (const [platform, arch] of [["darwin", "arm64"], ["darwin", "x64"], ["win32", "x64"], ["linux", "x64"]] as const) {
    expect(zipFor(platform, arch).endsWith(zipEnding(platform, arch))).toBe(true);
    expect(zipFor(platform, arch, true).endsWith(zipEnding(platform, arch))).toBe(false);
  }
});
