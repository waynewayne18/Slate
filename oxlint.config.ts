import { defineConfig } from "oxlint";

/** What each part may use. Any other import between parts is refused, so a change only reaches the parts that name it here. */
const USES = {
  "packages/shared": [],
  "packages/engine": ["shared"],
  "packages/core": ["shared", "engine"],
  "apps/server": ["shared", "core"],
  "apps/web": ["shared", "engine"],
  "apps/preview": ["shared", "engine", "core", "web"],
  "apps/desktop": ["shared", "server"],
} satisfies Record<string, string[]>;

type Part = keyof typeof USES;
interface Refused { regex: string; message: string }
const only = (...refused: Refused[]) => ({ "eslint/no-restricted-imports": ["error", { patterns: refused }] as ["error", { patterns: Refused[] }] });

const parts = Object.keys(USES).map((part) => part.split("/")[1]!);
/** Every part that `part` doesn't name above. */
const others = (part: Part): Refused => {
  const uses: string[] = USES[part];
  return { regex: `^@snow/(${parts.filter((other) => !uses.includes(other)).join("|")})(/|$)`, message: `${part} may use ${uses.join(", ") || "no other part"}. See docs/adr/003.` };
};

const tabs = "flashcards|smart|quickfire|revise|test|timer|progress|snow-md|games";
const otherTab: Refused = { regex: `^(\\.\\./)+(${tabs})/`, message: "Tabs don't know each other. Move what they share to ui/ or app/." };
const anyScreen: Refused = { regex: "(^|/)features/", message: "What screens share doesn't know the screens." };
const otherConnection: Refused = { regex: "^\\.\\./(chat-completions|chatgpt|claude-api|claude-code|copilot|snow-credits)/", message: "Connections don't know each other. Move what they share up to connections/." };

export default defineConfig({
  plugins: ["typescript", "unicorn", "oxc", "import", "promise", "react", "jsx-a11y"],
  categories: { correctness: "error" },
  rules: {
    "import/no-cycle": "error",
    // These look for a key handler on each element. Snow Study has its keys in one place, useKeys, and a button beside whatever else the mouse can do.
    "jsx-a11y/click-events-have-key-events": "off",
    "jsx-a11y/no-static-element-interactions": "off",
    "jsx-a11y/no-noninteractive-element-interactions": "off",
    // A question takes the focus so that it can be answered at once, and the tutor's log so that the arrow keys scroll it.
    "jsx-a11y/no-autofocus": "off",
    "jsx-a11y/no-noninteractive-tabindex": "off",
    // They would have <output> for every status and a label in the empty corner of a table.
    "jsx-a11y/prefer-tag-over-role": "off",
    "jsx-a11y/control-has-associated-label": "off",
  },
  options: { denyWarnings: true, reportUnusedDisableDirectives: "error" },
  ignorePatterns: ["**/dist", "**/dist-*", "release"],
  overrides: [
    ...(Object.keys(USES) as Part[]).map((part) => ({ files: [`${part}/src/**`], rules: only(others(part)) })),
    { files: ["apps/web/src/features/*/**"], rules: only(others("apps/web"), otherTab) },
    { files: ["apps/web/src/{ui,art}/**"], rules: only(others("apps/web"), anyScreen) },
    { files: ["apps/server/src/connections/*/**"], rules: only(others("apps/server"), otherConnection) },
  ],
});
