import { pages } from "../features/pages.ts";
import { TopBar } from "../features/home/top-bar.tsx";
import { Icon } from "../ui/index.tsx";
import { Link, type PageId } from "./router.tsx";
import { useTitle } from "./use-title.ts";

/** One of the pages that aren't about one topic, as Home opens it. Inside a topic it stands beside the sidebar instead. */
export function PageScreen({ page }: { page: PageId }) {
  const { label, Screen } = pages.find(({ id }) => id === page)!;
  useTitle(label);
  return <><TopBar><Link className="btn quiet" to={{ screen: "home" }}><Icon name="topics" />All topics</Link><PageLinks except={page} /></TopBar><main tabIndex={-1}><Screen /></main></>;
}

/** The ways to these pages, for the bar at the top. On a phone only their icons fit. */
export const PageLinks = ({ except }: { except?: PageId }) => pages.filter(({ id }) => id !== except).map(({ id, label, icon }) => <Link key={id} className="btn quiet" aria-label={label} to={{ screen: id }}><Icon name={icon} /><span className="top-bar-word">{label}</span></Link>);
