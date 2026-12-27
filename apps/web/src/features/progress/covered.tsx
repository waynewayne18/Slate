import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Coverage } from "@snow/shared";
import { capital, colorNames } from "../../app/color-names.ts";
import { Link } from "../../app/router.tsx";
import { useSettings } from "../../app/settings.tsx";
import { useStored } from "../../app/use-kept.ts";
import { distanceFor } from "../../art/discs.ts";
import { Discs } from "../../ui/index.tsx";

/** In cells. Side by side, the discs keep a small gap, so that nothing covered doesn't look like a little. */
const RADIUS = 26, GAP = 2, COLUMNS = 4 * RADIUS + GAP + 2, ROWS = 2 * RADIUS + 2, LARGEST_CELL = 4;

/** Snow Study's picture with its meaning: one disc is the material, the other is the student, and they share what has been covered. */
export function Covered({ topic, coverage: { covered, total } }: { topic: string; coverage: Coverage }) {
  const share = covered / total, { learned, ahead } = colorNames(useSettings().settings.colors);
  // It starts from the last visit, so what moves is what has been covered since.
  const [seen, setSeen] = useStored(`progress/${topic}/covered`, 0);
  useEffect(() => setSeen(share), [share, setSeen]);
  const space = useRef<HTMLDivElement>(null);
  const [cell, setCell] = useState(LARGEST_CELL);
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => setCell(Math.max(1, Math.min(LARGEST_CELL, Math.floor(entry!.contentRect.width / COLUMNS)))));
    observer.observe(space.current!);
    return () => observer.disconnect();
  }, []);
  const go = (tab: string) => ({ screen: "topic" as const, topic, tab });
  return <section className="progress-covered">
    <div className="stack">
      <h2><strong>{covered} of {total}</strong> {total === 1 ? "concept" : "concepts"} covered in smart questions</h2>
      <p className="soft">{capital(ahead)} is your material, {learned} is you. The overlap is what you have covered.</p>
      {covered < total ? <Link className="btn primary" to={go("smart")}>{covered ? "Carry on with smart questions" : "Start smart questions"}</Link> : <Link className="btn primary" to={go("test")}>Take a test</Link>}
    </div>
    <div ref={space} className="progress-discs"><Discs columns={COLUMNS} rows={ROWS} radius={RADIUS} distance={seen ? distanceFor(seen, RADIUS) : 2 * RADIUS + GAP} cell={cell} /></div>
  </section>;
}
