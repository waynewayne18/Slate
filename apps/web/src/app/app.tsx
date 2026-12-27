import { useLayoutEffect, useRef } from "react";
import type { Api } from "@snow/shared";
import { Home } from "../features/home/index.tsx";
import { SettingsScreen } from "../features/settings/index.tsx";
import { ApiProvider } from "./api-context.tsx";
import { ClockProvider } from "./clock/provider.tsx";
import { ErrorBoundary } from "./error-boundary.tsx";
import { RouterProvider, usePlace, type Router } from "./router.tsx";
import { SettingsProvider } from "./settings.tsx";
import { Workspace } from "./workspace.tsx";
import "../styles/fonts.css";
import "../styles/tokens.css";
import "../styles/palettes.css";
import "../styles/base.css";

/** All of Snow Study's screens. Give it something that answers `Api` and somewhere to keep the current place. */
export const App = ({ api, router }: { api: Api; router: Router }) => <ApiProvider api={api}><RouterProvider router={router}><SettingsProvider><ClockProvider><Screen /></ClockProvider></SettingsProvider></RouterProvider></ApiProvider>;

function Screen() {
  const place = usePlace(), before = useRef(place);
  // Every place opens at its top. When what had the focus went away with the last one, the focus goes there too, or a keyboard would start from the logo each time.
  // This comes before the screen's own effects, so a screen can still go straight to one part of itself.
  useLayoutEffect(() => {
    if (before.current === place) return;
    before.current = place;
    scrollTo(0, 0);
    if (document.activeElement === document.body) document.querySelector<HTMLElement>("main")?.focus({ preventScroll: true });
  }, [place]);
  if (place.screen === "topic") return <Workspace topic={place.topic} tab={place.tab} />;
  return <ErrorBoundary key={place.screen}>{place.screen === "settings" ? <SettingsScreen /> : <Home />}</ErrorBoundary>;
}
