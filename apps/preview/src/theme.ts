import type { Api, Settings } from "@snow/shared";

const root = document.documentElement;
const isTheme = (value: string | undefined): value is Settings["theme"] => value === "light" || value === "dark";

/** The page around the preview can choose a theme by writing it on the root, before or after Snow Study opens. Snow Study then takes it over as its own setting. */
export async function followTheme(api: Api, onChange: () => void): Promise<void> {
  const follow = async () => {
    const wanted = root.dataset.theme;
    if (!isTheme(wanted) || wanted === (await api.settings()).theme) return false;
    await api.saveSettings({ theme: wanted });
    return true;
  };
  await follow();
  // Snow Study writes there too, when the student changes the theme. That is saved by the time a timeout runs, so it isn't taken for a change from outside.
  new MutationObserver(() => setTimeout(async () => { if (await follow()) onChange(); })).observe(root, { attributeFilter: ["data-theme"] });
}
