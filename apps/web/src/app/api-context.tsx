import { createContext, use, type ReactNode } from "react";
import type { Api } from "@slate/shared";

const Context = createContext<Api | null>(null);
export const ApiProvider = ({ api, children }: { api: Api; children: ReactNode }) => <Context value={api}>{children}</Context>;
/** The only way a screen reaches data. The app and the preview each give a different one. */
export function useApi(): Api {
  const api = use(Context);
  if (!api) throw new Error("ApiProvider is missing");
  return api;
}
