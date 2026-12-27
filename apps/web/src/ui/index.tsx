import { useEffect, useEffectEvent, useId, useRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import type { Loaded } from "../app/use-load.ts";
import { Creature, Icon, type IconName } from "./art.tsx";
import "./ui.css";

export * from "./art.tsx";
export * from "./prose.tsx";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { look?: "primary" | "quiet"; icon?: IconName };
/** With an icon and no text, give it an `aria-label`. */
export function Button({ look, icon, className = "", children, ...rest }: ButtonProps) {
  return <button type="button" className={`btn ${look ?? ""} ${children ? "" : "icon-only"} ${className}`} title={children ? undefined : rest["aria-label"]} {...rest}>{icon && <Icon name={icon} />}{children}</button>;
}

/** One choice from a few, all visible. */
export function Choice<T extends string | number>({ legend, options, value, onChange }: { legend: string; options: readonly { value: T; label: string; picture?: ReactNode }[]; value: T; onChange: (value: T) => void }) {
  return <fieldset className="choice"><legend>{legend}</legend>{options.map((o) => <label key={o.value}><input type="radio" name={legend} checked={o.value === value} onChange={() => onChange(o.value)} />{o.picture}{o.label}</label>)}</fieldset>;
}

/** Something that is on or off. `about` says what it does. */
export function Switch({ label, about, value, onChange }: { label: string; about?: ReactNode; value: boolean; onChange: (value: boolean) => void }) {
  const id = useId();
  return <div className="switch"><label>{label}<input type="checkbox" role="switch" checked={value} aria-checked={value} aria-describedby={about ? id : undefined} onChange={(e) => onChange(e.target.checked)} /></label>{about && <p id={id} className="soft small">{about}</p>}</div>;
}

interface PageProps { title: string; actions?: ReactNode; wide?: boolean; /** For a page that replaces what the student was just using: it opens at the top, with the focus on its heading. */ focus?: boolean; children: ReactNode }
export function Page({ title, actions, wide, focus, children }: PageProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  const arrive = useEffectEvent(() => { if (focus) { scrollTo(0, 0); heading.current?.focus({ preventScroll: true }); } });
  useEffect(() => { arrive(); }, [title]);
  return <div className={wide ? "page wide" : "page"}><header className="page-head"><h1 ref={heading} tabIndex={-1}>{title}</h1>{actions}</header>{children}</div>;
}
export const Panel = ({ title, className = "", children }: { title?: string; className?: string; children: ReactNode }) => <section className={`panel stack ${className}`}>{title && <h2>{title}</h2>}{children}</section>;
export const Notice = ({ children, role = "status" }: { children: ReactNode; role?: "status" | "alert" }) => <div className="notice notched" role={role}>{children}</div>;
/** Says why there is nothing here and what to do about it. */
export const Empty = ({ creature, title, children }: { creature: string; title: string; children: ReactNode }) => <div className="empty"><Creature name={creature} size={96} motion="idle" /><h2>{title}</h2>{children}</div>;

interface DialogProps { title: ReactNode; /** Called however it was closed: by `close`, or with the Escape key. */ onClose: () => void; /** Puts the focus on the heading, for when a key that is still held down could press the first button. */ focusTitle?: boolean; /** For one that is a page of its own. */ wide?: boolean; /** Out of the way, with the page behind it in full view. */ aside?: boolean; children: (close: () => void) => ReactNode }
/** A question over the page. It is open for as long as it is on screen, and the first thing in it gets the focus. */
export function Dialog({ title, onClose, focusTitle, wide, aside, children }: DialogProps) {
  const dialog = useRef<HTMLDialogElement>(null), heading = useRef<HTMLHeadingElement>(null), id = useId();
  const open = useEffectEvent(() => { dialog.current!.showModal(); if (focusTitle) heading.current!.focus(); });
  useEffect(() => { open(); }, []);
  // Closed the browser's own way, which gives the focus back to what opened it.
  return <dialog ref={dialog} className={`dialog ${wide ? "wide" : ""} ${aside ? "aside" : ""}`} aria-labelledby={id} onClose={onClose}><h2 id={id} ref={heading} tabIndex={focusTitle ? -1 : undefined}>{title}</h2><Inside close={() => dialog.current?.close()}>{children}</Inside></dialog>;
}
const Inside = ({ close, children }: { close: () => void; children: DialogProps["children"] }) => children(close);

/** Progress as a row of blocks. The label is read aloud, so put the real numbers in it. */
export function Blocks({ value, max, count = 12, label }: { value: number; max: number; count?: number; label: string }) {
  const filled = max > 0 ? (value / max) * count : 0;
  return <div className="blocks" role="img" aria-label={label}>{Array.from({ length: count }, (_, i) => <i key={i} className={i + 0.75 <= filled ? "on" : i + 0.2 <= filled ? "half" : ""} />)}</div>;
}
/** Marks as hearts. Always put the numbers beside them. */
export const Hearts = ({ awarded, max, size = 24 }: { awarded: number; max: number; size?: number }) => <span className="hearts" aria-hidden="true">{Array.from({ length: max }, (_, i) => <span key={i} className={i < awarded ? "on" : ""}><Icon name="heart" size={size} /></span>)}</span>;

export function Await<T>({ load, children }: { load: Loaded<T>; children: (data: T) => ReactNode }) {
  if (load.data !== undefined) return children(load.data);
  if (load.error) return <Notice role="alert"><div className="row"><span className="grow">{load.error}</span><Button onClick={load.reload}>Try again</Button></div></Notice>;
  return <Loading />;
}
export const Loading = () => <div className="loading" role="status"><i /><i /><i /><span className="sr">Loading</span></div>;
