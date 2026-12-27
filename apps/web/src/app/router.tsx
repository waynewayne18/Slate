import { createContext, use, useSyncExternalStore, type AnchorHTMLAttributes, type ReactNode } from "react";

/** The pages that aren't about one topic (see `features/pages.ts`). Each opens from the first page, and inside a topic beside its sidebar. */
export const PAGES = ["ai", "settings"] as const;
export type PageId = (typeof PAGES)[number];
export type Place = { screen: "home" } | { screen: PageId } | { screen: "topic"; topic: string; tab: string };
/** Keeps track of the place on screen. The app keeps it in the address, the preview in memory. */
export interface Router { place(): Place; go(place: Place): void; href(place: Place): string | undefined; subscribe(changed: () => void): () => void }

/** #/, #/ai, #/settings or #/t/topic/tab, so the back button and a refresh keep your place. */
export function hashRouter(): Router {
  const href = (p: Place) => p.screen === "home" ? "#/" : p.screen === "topic" ? `#/t/${encodeURIComponent(p.topic)}/${p.tab}` : `#/${p.screen}`;
  let hash: string | undefined, place: Place = { screen: "home" };
  return {
    href, go: (p) => { location.hash = href(p); },
    subscribe: (changed) => { addEventListener("hashchange", changed); return () => removeEventListener("hashchange", changed); },
    place: () => {
      if (hash !== location.hash) {
        hash = location.hash;
        const [, first, topic, tab] = hash.split("/");
        place = first === "t" && topic ? { screen: "topic", topic: decodeURIComponent(topic), tab: tab ?? "" } : { screen: PAGES.find((page) => page === first) ?? "home" };
      }
      return place;
    },
  };
}
export function memoryRouter(place: Place = { screen: "home" }): Router {
  const listeners = new Set<() => void>();
  return { place: () => place, href: () => undefined, go: (p) => { place = p; listeners.forEach((f) => f()); }, subscribe: (f) => { listeners.add(f); return () => listeners.delete(f); } };
}

const Context = createContext<Router | null>(null);
export const RouterProvider = ({ router, children }: { router: Router; children: ReactNode }) => <Context value={router}>{children}</Context>;
export function useRouter(): Router {
  const router = use(Context);
  if (!router) throw new Error("RouterProvider is missing");
  return router;
}
export function usePlace(): Place { const router = useRouter(); return useSyncExternalStore(router.subscribe, router.place); }

export function Link({ to, children, ...rest }: { to: Place } & AnchorHTMLAttributes<HTMLAnchorElement>) {
  const router = useRouter(), href = router.href(to);
  return <a {...rest} href={href ?? "#"} onClick={(e) => { rest.onClick?.(e); if (href === undefined) { e.preventDefault(); router.go(to); } }}>{children}</a>;
}
