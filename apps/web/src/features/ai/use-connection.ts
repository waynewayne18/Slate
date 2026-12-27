import type { ConnectionInfo } from "@snow/shared";
import { useApi } from "../../app/api-context.tsx";
import { useSettings } from "../../app/settings.tsx";

export interface ConnectionProps {
  info: ConnectionInfo;
  /** Whether this is the one that Snow Study uses. */
  used: boolean;
  /** Whether Snow Study has none that it can use. */
  missing: boolean;
  reload: () => void;
}

/** Sets a connection up or undoes that, then reads the new state. When Snow Study has none to use, the one being set up is the one meant. */
export function useConnection({ info: { id }, missing, reload }: ConnectionProps) {
  const api = useApi(), { change, reload: reloadSettings } = useSettings();
  const connect = async (key?: string) => {
    const result = await api.connect(id, key);
    if (missing) change({ connection: id }); else reloadSettings();
    reload();
    return result;
  };
  const disconnect = async () => { await api.disconnect(id); reload(); };
  return { connect, disconnect };
}
