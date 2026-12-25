import type { Api } from "@slate/shared";
import { Home } from "../features/home/index.tsx";
import { SettingsScreen } from "../features/settings/index.tsx";
import { ApiProvider } from "./api-context.tsx";
import { RouterProvider, usePlace, type Router } from "./router.tsx";
import { SettingsProvider } from "./settings.tsx";
import { Workspace } from "./workspace.tsx";
import "../styles/fonts.css";
import "../styles/tokens.css";
import "../styles/base.css";

/** All of Slate's screens. Give it something that answers `Api` and somewhere to keep the current place. */
export const App = ({ api, router }: { api: Api; router: Router }) => <ApiProvider api={api}><RouterProvider router={router}><SettingsProvider><Screen /></SettingsProvider></RouterProvider></ApiProvider>;

function Screen() {
  const place = usePlace();
  if (place.screen === "topic") return <Workspace topic={place.topic} tab={place.tab} />;
  return place.screen === "settings" ? <SettingsScreen /> : <Home />;
}
