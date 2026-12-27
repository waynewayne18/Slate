import { OutsideLink } from "../../ui/outside-link.tsx";

/** Where to go without paying anything. */
export const FreeHint = () => <p className="ais-hint small">hint: GitHub Copilot and OpenRouter are free to start with but may perform worse than paid models. There's a limit on how much you can use them. <OutsideLink href="https://github.com/features/copilot/plans">Sign up for GitHub Copilot</OutsideLink> or <OutsideLink href="https://openrouter.ai/sign-up">sign up for OpenRouter</OutsideLink>.</p>;
