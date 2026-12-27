import { createContext, use, useCallback, useEffect, useLayoutEffect, useState, type ReactNode } from "react";
import { Colors, defaultSettings, type Settings } from "@snow/shared";
import { useApi } from "./api-context.tsx";

interface Value { settings: Settings; change: (patch: Partial<Settings>) => void; reload: () => void; /** Whether these are the saved ones. */ ready: boolean; error?: string }
const Context = createContext<Value | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const api = useApi();
  // Until the saved settings arrive, the page keeps the theme and colours that it opened with.
  const [settings, setSettings] = useState<Settings>(() => {
    const { theme, colors } = document.documentElement.dataset;
    return { ...defaultSettings, theme: theme === "light" ? "light" : "dark", colors: Colors.catch(defaultSettings.colors).parse(colors) };
  });
  const [error, setError] = useState<string>(), [ready, setReady] = useState(false);
  const load = useCallback(() => api.settings().then((saved) => { setSettings(saved); setReady(true); }), [api]);
  const reload = useCallback(() => { load().then(() => setError(undefined), (e: Error) => setError(e.message)); }, [load]);
  useEffect(reload, [reload]);
  // Before the other effects, because a picture that is painted by one of them reads its colours from the page.
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = settings.theme;
    document.documentElement.dataset.colors = settings.colors;
    // The desktop app's title bar, and the bars of a phone's browser, take their colour from this.
    document.querySelector("meta[name=theme-color]")?.setAttribute("content", getComputedStyle(document.documentElement).getPropertyValue("--ground"));
  }, [settings.theme, settings.colors]);
  const change = (patch: Partial<Settings>) => {
    setSettings((s) => ({ ...s, ...patch }));
    // If it can't be saved, the screen goes back to what is saved and says why.
    api.saveSettings(patch).then(() => setError(undefined), (e: Error) => { setError(e.message); load().catch(() => undefined); });
  };
  return <Context value={{ settings, change, reload, ready, ...(error ? { error } : {}) }}>{children}</Context>;
}
export function useSettings(): Value {
  const value = use(Context);
  if (!value) throw new Error("SettingsProvider is missing");
  return value;
}
