import { useSettings } from "../../app/settings.tsx";
import { Switch } from "../../ui/index.tsx";

const SWITCHES = [
  ["checkQuestions", "Check new questions", "Your agent reads the questions it wrote once more and repairs weak or unfair ones. This uses more tokens."],
  ["ratings", "Thumbs up and down", "Your agent learns from what you rate. What you mark down doesn't come up again. Ratings stay on this computer and a few go along when it writes more."],
  ["suggestions", "snow.md updates itself", "After every 5 new ratings your agent looks for a pattern and adds a line to snow.md on this computer. You see each line there and can undo it. This uses a few tokens."],
] as const;

/** The ways the agent gets better, each with its own switch. Settings and snow.md both show them. */
export function Improving() {
  const { settings, change } = useSettings();
  return SWITCHES.map(([key, name, about]) => <Switch key={key} label={name} about={key === "suggestions" && !settings.ratings ? `${about} It needs thumbs up and down to be on.` : about} value={settings[key]} onChange={(value) => change({ [key]: value })} />);
}
