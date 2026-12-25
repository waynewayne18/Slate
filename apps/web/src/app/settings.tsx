import { createContext, use, useCallback, useEffect, useState, type ReactNode } from "react";
import { defaultSettings, type Settings } from "@slate/shared";
import { useApi } from "./api-context.tsx";

interface Value { settings: Settings; change: (patch: Partial<Settings>) => void; reload: () => void; error?: string }
const Context = createContext<Value | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const api = useApi();
  const [settings, setSettings] = useState<Settings>(defaultSettings);
  const [error, setError] = useState<string>();
  const reload = useCallback(() => { api.settings().then((s) => { setSettings(s); setError(undefined); }, (e: Error) => setError(e.message)); }, [api]);
  useEffect(reload, [reload]);
  useEffect(() => { document.documentElement.dataset.theme = settings.theme; }, [settings.theme]);
  const change = (patch: Partial<Settings>) => {
    setSettings((s) => ({ ...s, ...patch }));
    api.saveSettings(patch).then(() => setError(undefined), (e: Error) => { reload(); setError(e.message); });
  };
  return <Context value={{ settings, change, reload, ...(error ? { error } : {}) }}>{children}</Context>;
}
export function useSettings(): Value {
  const value = use(Context);
  if (!value) throw new Error("SettingsProvider is missing");
  return value;
}
