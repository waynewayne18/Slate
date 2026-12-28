import { useSettings } from "../../app/settings.tsx";
import { Button, Dialog } from "../../ui/index.tsx";
import { FirstLook } from "../settings/look.tsx";

const LOOK = "look", BETA = "beta";
/** What a student sees once, one after the other. The colours are only for somebody new (`fresh`). */
export function Welcome({ fresh }: { fresh: boolean }) {
  const { settings: { dismissed }, ready, change } = useSettings();
  const seen = (what: string) => () => change({ dismissed: [...dismissed, what] });
  if (!ready) return null;
  if (fresh && !dismissed.includes(LOOK)) return <FirstLook onClose={seen(LOOK)} />;
  if (dismissed.includes(BETA)) return null;
  return <Dialog title="Welcome to the beta" onClose={seen(BETA)}>{(close) => <>
    <p>Snow Study is still in beta, honest feedback will be much appreciated to improve the app's core functionalities. Contact the developer using the button on the top right.</p>
    <Button look="primary" onClick={close}>Got it</Button>
  </>}</Dialog>;
}
