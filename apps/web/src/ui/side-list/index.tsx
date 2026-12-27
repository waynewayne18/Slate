import { useEffect, useRef, type CSSProperties, type ReactNode, type RefObject } from "react";
import { flushSync } from "react-dom";
import { useSettings } from "../../app/settings.tsx";
import { useAway, useEdge, useRightSide, type Edge } from "../../app/use-edge.ts";
import { Button, Icon, type IconName } from "../index.tsx";
import "./side-list.css";

export interface SideItem {
  id: string;
  /** What the button shows: a number, an icon, or a line of text. */
  label: ReactNode;
  icon?: IconName;
  /** The whole of it in words, for a screen reader and for the mouse. */
  name: string;
  /** From 0 to 1, how much of its marks it got. Done without marks yet counts as 1. Leave it out if it is still ahead. */
  done?: number | undefined;
  flagged?: boolean;
}
interface SideGroup { id: string; name?: string; items: SideItem[] }

export interface SideListState { bar: Edge; opener: RefObject<HTMLButtonElement | null> }
export function useSideList(): SideListState { return { bar: useEdge(), opener: useRef<HTMLButtonElement>(null) }; }

/** Brings the list out without a mouse at the side. It goes in the heading of the page. */
export function SideListButton({ list: { bar, opener }, children }: { list: SideListState; children: ReactNode }) {
  const open = () => {
    flushSync(() => bar.change(true));
    (document.querySelector<HTMLElement>("#side-list [aria-current]") ?? document.querySelector<HTMLElement>("#side-list button"))?.focus();
  };
  return <button ref={opener} type="button" className="btn side-list-button" aria-expanded={bar.open} aria-controls="side-list" onClick={open}><Icon name="list" />{children}</button>;
}

interface SideListProps {
  list: SideListState;
  title: string;
  groups: readonly SideGroup[];
  /** The id of the item on screen. */
  current?: string | undefined;
  /** Items are lines of text and not numbers. */
  lines?: boolean;
  /** Nothing can be chosen, as while an answer is being marked. */
  busy?: boolean;
  onGo: (id: string) => void;
  /** Buttons that belong to the whole list. */
  children?: ReactNode;
}

/** Everything a tab goes through, to go straight to any of it. It lies over the page while the mouse is at the right side or its button was pressed, and beside it when locked. */
export function SideList({ list: { bar, opener }, title, groups, current, lines, busy, onGo, children }: SideListProps) {
  const { settings: { listLocked: locked }, change: changeSettings } = useSettings();
  const strip = useRef<HTMLDivElement>(null), panel = useRef<HTMLElement>(null), away = useAway(bar, panel, opener);
  useRightSide(bar, strip, panel);
  // Only the list itself moves. The page behind it stays where it is.
  useEffect(() => {
    const box = panel.current!.querySelector(".side-list-items")!, item = box.querySelector("[aria-current]");
    if (!item) return;
    const from = box.getBoundingClientRect(), at = item.getBoundingClientRect();
    if (at.top < from.top || at.bottom > from.bottom) box.scrollTop += at.top - from.top - from.height / 2;
  }, [current, bar.open]);
  const go = (id: string) => { onGo(id); bar.change(false); };
  return <div ref={strip} className={`edge right ${bar.open ? "open" : ""} ${locked ? "locked" : ""}`}>
    <aside ref={panel} id="side-list" className="side-list" aria-label={title} {...away}>
      <header className="side-list-top"><h2>{title}</h2><Button look="quiet" icon={locked ? "locked" : "unlocked"} className="side-list-lock" aria-pressed={locked} aria-label="Keep this bar open" onClick={() => { changeSettings({ listLocked: !locked }); bar.change(locked); }} /><Button look="quiet" icon="close" className="side-list-close" aria-label="Close this bar" onClick={() => { bar.change(false); opener.current?.focus(); }} /></header>
      <nav className={lines ? "side-list-items lines" : "side-list-items"} aria-label={title}>{groups.map((group) => <section key={group.id}>
        {group.name && <h3><bdi>{group.name}</bdi></h3>}
        <div>{group.items.map((item) => <button key={item.id} type="button" className={look(item)} style={{ "--share": item.done ?? 0 } as CSSProperties} title={item.name} aria-label={item.name} aria-current={item.id === current ? "step" : undefined} aria-disabled={busy} onClick={() => { if (!busy) go(item.id); }}>
          {item.icon ? <Icon name={item.icon} /> : <span dir={lines ? "auto" : undefined}>{item.label}</span>}{item.flagged && <span className="side-list-flag"><Icon name="flag" size={12} /></span>}
        </button>)}</div>
      </section>)}</nav>
      {children && <footer className="side-list-end">{children}</footer>}
    </aside>
  </div>;
}

const look = ({ done }: SideItem) => (done === undefined ? "" : done === 1 ? "full" : "part");
