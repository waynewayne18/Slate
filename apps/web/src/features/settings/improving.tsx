import { useSettings } from "../../app/settings.tsx";
import { Choice } from "../../ui/index.tsx";

const ON_OFF = [{ value: "on", label: "On" }, { value: "off", label: "Off" }] as const;
const SWITCHES = [
  ["checkQuestions", "Check new questions", "Your agent reads the questions it wrote once more before you see them. It repairs any that your material can't answer, that are marked unfairly or that repeat another. This uses more tokens."],
  ["ratings", "Thumbs up and down", "Rate questions, flashcards and notes. What you mark down doesn't come up again, and your agent learns from your ratings when it writes more. They stay on this computer, and a few go along with those requests."],
  ["suggestions", "Suggestions for slate.md", "When your ratings show a pattern, your agent suggests a line for slate.md, and you decide whether to add it. It looks after every 5 new ratings, which uses a few tokens."],
] as const;

/** The ways the agent gets better, each with its own switch. Settings and slate.md both show them. */
export function Improving() {
  const { settings, change } = useSettings();
  return <>{SWITCHES.map(([key, name, about]) => <div key={key} className="stack">
    <Choice legend={name} options={ON_OFF} value={settings[key] ? "on" : "off"} onChange={(value) => change({ [key]: value === "on" })} />
    <p className="soft small">{about}{key === "suggestions" && !settings.ratings && " It needs thumbs up and down to be on."}</p>
  </div>)}</>;
}
