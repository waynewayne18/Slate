import { useRef, type ReactNode, type RefObject } from "react";
import type { Folder, TopicSummary } from "@snow/shared";
import { Contact } from "../features/contact.tsx";
import { pages } from "../features/pages.ts";
import { tabs } from "../features/tabs.ts";
import { Button, Creature, Icon, type IconName } from "../ui/index.tsx";
import { byFolder } from "./by-folder.ts";
import { Link, useRouter, type Place } from "./router.tsx";
import { useSettings } from "./settings.tsx";
import { useAway, type Edge } from "./use-edge.ts";

interface SidebarProps {
  topic: string;
  tab: string;
  topics: TopicSummary[];
  folders: Folder[];
  edge: Edge;
  /** What brings the sidebar out by hand. It gets the focus back. */
  opener: RefObject<HTMLButtonElement | null>;
  onChoose: () => void;
  children: ReactNode;
}

/** The topic's tabs. It lies over the page while the mouse is at the left edge or the menu button was pressed, and beside it when locked. */
export function Sidebar({ topic, tab, topics, folders, edge: bar, opener, onChoose, children }: SidebarProps) {
  const { settings: { sidebarLocked: locked }, change: changeSettings } = useSettings();
  const nav = useRef<HTMLElement>(null), away = useAway(bar, nav, opener, listIsOpen);
  const lock = () => { changeSettings({ sidebarLocked: !locked }); bar.change(locked); };

  const row = (label: string, icon: IconName, to: Place, current: boolean) => <Link key={label} className="tab" to={to} aria-current={current ? "page" : undefined} onClick={onChoose}><Icon name={icon} />{label}</Link>;
  const tabRow = ({ id, label, icon }: Pick<(typeof tabs)[number], "id" | "label" | "icon">) => row(label, icon, { screen: "topic", topic, tab: id }, id === tab);
  // In a narrow window the edge covers the whole page while the bar is out, so the bar listens to the mouse as well.
  return <div className={bar.open ? "edge open" : "edge"} {...bar.edge}>
    <nav ref={nav} id="sidebar" className="sidebar" aria-label="Topic and tabs" {...bar.edge} {...away}>
      <div className="sidebar-top"><Switcher topic={topic} topics={topics} folders={folders} tab={tab} /><Button look="quiet" icon={locked ? "locked" : "unlocked"} aria-pressed={locked} aria-label="Keep the sidebar open" onClick={lock} /></div>
      {tabs.filter((t) => !t.everywhere).map(tabRow)}
      <div className="sidebar-end">{children}{tabs.filter((t) => t.everywhere).map(tabRow)}{row("All topics", "topics", { screen: "home" }, false)}{pages.map(tabRow)}<Contact className="tab" /></div>
    </nav>
  </div>;
}

/** A real select, so the keyboard, typing to find and screen readers work as everywhere. Newer browsers draw the creatures in its list too. */
function Switcher({ topic, topics, folders, tab }: Pick<SidebarProps, "topic" | "topics" | "folders" | "tab">) {
  const router = useRouter(), current = topics.find((t) => t.id === topic);
  const { filled, loose } = byFolder(topics, folders);
  const groups = [...filled.map(({ folder, topics: inside }) => ({ id: folder.id, name: folder.name, inside })), { id: "", name: "Not in a folder", inside: loose }].filter((group) => group.inside.length);
  const option = (t: TopicSummary) => <option key={t.id} value={t.id}><TopicCreature topic={t} size={32} /><bdi>{t.name}</bdi></option>;
  return <label className="switcher">
    <TopicCreature topic={current} size={40} /><strong><bdi>{current?.name}</bdi></strong><Icon name="down" /><span className="sr">Switch topic</span>
    <select value={topic} onChange={(e) => router.go({ screen: "topic", topic: e.target.value, tab })}>{folders.length ? groups.map(({ id, name, inside }) => <optgroup key={id} label={name}>{inside.map(option)}</optgroup>) : loose.map(option)}</select>
  </label>;
}

export const TopicCreature = ({ topic, size }: { topic: TopicSummary | undefined; size: number }) => <Creature name={topic?.name ?? ""} size={size} fill={topic?.coverage.total ? topic.coverage.covered / topic.coverage.total : 0} />;

/** Escape closes an open list first. A browser that can't tell us draws the list itself and keeps the key. */
const listIsOpen = (nav: HTMLElement) => CSS.supports("selector(:open)") && nav.querySelector("select:open") !== null;
