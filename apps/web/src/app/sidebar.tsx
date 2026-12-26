import { useEffect, useEffectEvent, useRef, type FocusEvent, type ReactNode, type RefObject } from "react";
import type { Folder, TopicSummary } from "@slate/shared";
import { tabs } from "../features/tabs.ts";
import { Button, Creature, Icon, type IconName } from "../ui/index.tsx";
import { byFolder } from "./by-folder.ts";
import { Link, useRouter, type Place } from "./router.tsx";
import { useSettings } from "./settings.tsx";
import type { useEdge } from "./use-edge.ts";

interface SidebarProps {
  topic: string;
  tab: string;
  topics: TopicSummary[];
  folders: Folder[];
  edge: ReturnType<typeof useEdge>;
  /** What brings the sidebar out by hand. It gets the focus back. */
  opener: RefObject<HTMLButtonElement | null>;
  onChoose: () => void;
  children: ReactNode;
}

/** The topic's tabs. It lies over the page while the mouse is at the left edge or the menu button was pressed, and beside it when locked. */
export function Sidebar({ topic, tab, topics, folders, edge: { open, change, edge }, opener, onChoose, children }: SidebarProps) {
  const { settings: { sidebarLocked: locked }, change: changeSettings } = useSettings();
  const nav = useRef<HTMLElement>(null);
  const press = useEffectEvent((e: KeyboardEvent) => {
    if (e.key !== "Escape" || e.defaultPrevented || listIsOpen(nav.current!)) return;
    if (nav.current!.contains(document.activeElement)) opener.current?.focus();
    change(false);
  });
  const touch = useEffectEvent((e: PointerEvent) => { if (!nav.current!.contains(e.target as Node)) change(false); });
  useEffect(() => {
    if (!open) return;
    addEventListener("keydown", press); addEventListener("pointerdown", touch);
    return () => { removeEventListener("keydown", press); removeEventListener("pointerdown", touch); };
  }, [open]);
  const leave = (e: FocusEvent) => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) change(false); };
  const lock = () => { changeSettings({ sidebarLocked: !locked }); change(locked); };

  const row = (label: string, icon: IconName, to: Place, current: boolean) => <Link key={label} className="tab" to={to} aria-current={current ? "page" : undefined} onClick={onChoose}><Icon name={icon} />{label}</Link>;
  return <div className={open ? "edge open" : "edge"} {...edge}>
    <nav ref={nav} id="sidebar" className="sidebar" aria-label="Topic and tabs" onBlur={leave}>
      <div className="sidebar-top"><Switcher topic={topic} topics={topics} folders={folders} tab={tab} /><Button look="quiet" icon={locked ? "locked" : "unlocked"} aria-pressed={locked} aria-label="Keep the sidebar open" onClick={lock} /></div>
      {tabs.map((t) => row(t.label, t.icon, { screen: "topic", topic, tab: t.id }, t.id === tab))}
      <div className="sidebar-end">{children}{row("All topics", "topics", { screen: "home" }, false)}{row("Settings", "settings", { screen: "topic", topic, tab: "settings" }, tab === "settings")}</div>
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
