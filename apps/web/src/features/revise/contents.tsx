import { Icon } from "../../ui/index.tsx";
import type { WrittenSection } from "../notes/sections.ts";

interface ContentsProps { sections: WrittenSection[]; current: number; onGo: (index: number) => void }

/** All the sections, for a screen with room beside the notes. */
export function SectionList({ sections, current, onGo }: ContentsProps) {
  return <nav className="revise-contents" aria-label="Sections"><ol>{sections.map((s, i) => <li key={s.id}>
    <button type="button" disabled={!s.notes} aria-current={i === current || undefined} onClick={() => onGo(i)}><span className="pixel">{s.number}</span><span>{s.title}{!s.notes && " (not written yet)"}</span></button>
  </li>)}</ol></nav>;
}

/** The same folded into one line that says where you are. */
export function SectionPicker({ sections, current, onGo }: ContentsProps) {
  const here = sections[current];
  return <label className="revise-picker"><strong><span>{here?.number}</span>{here?.title}</strong><Icon name="down" /><span className="sr">Go to section</span>
    <select value={current} onChange={(e) => onGo(Number(e.target.value))}>{sections.map((s, i) => <option key={s.id} value={i} disabled={!s.notes}>{s.number}. {s.title}{s.notes ? "" : " (not written yet)"}</option>)}</select></label>;
}
