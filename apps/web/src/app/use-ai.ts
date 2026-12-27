import { useEffect } from "react";
import type { ConnectionInfo } from "@snow/shared";
import { useApi } from "./api-context.tsx";
import { useSettings } from "./settings.tsx";
import { useLoad, useRepeat, type Loaded } from "./use-load.ts";

const LOOK_AGAIN_MS = 2000;

/** The AI that Snow Study uses: the one that was picked, or the first that is ready if none ever was. The core follows the same rule. */
const inUse = (connections: readonly ConnectionInfo[], picked: string) => connections.find((c) => (picked ? c.id === picked : c.ready));

/** Every way to reach an AI, and the one in use. A sign-in happens on another page, so it keeps looking while one is open, and looks again when the student comes back to this page. */
export function useAi(): Loaded<ConnectionInfo[]> & { ai?: ConnectionInfo; missing: boolean } {
  const api = useApi(), { settings } = useSettings();
  const load = useLoad(api.connections, "connections", settings.connection);
  const ai = load.data && inUse(load.data, settings.connection);
  useRepeat(load.reload, LOOK_AGAIN_MS, Boolean(load.data?.some((c) => c.waiting || c.fetching !== undefined)));
  useEffect(() => {
    addEventListener("focus", load.reload);
    return () => removeEventListener("focus", load.reload);
  }, [load.reload]);
  return { ...load, ...(ai ? { ai } : {}), missing: load.data !== undefined && !ai?.ready };
}
