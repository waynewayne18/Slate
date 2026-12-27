import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Discs } from "../../ui/index.tsx";

const CELL = 4;
/** About how wide the two discs are together, in cells, so that they show on both sides of what stands in front of them. */
const WIDTH = 258;
/** How much of the part they share shows above and below it, in cells. */
const SHOWN = 6;

/** Snow Study's two discs, as large as the space allows, with `children` in front of the part they share. They slide together when something is on its way in. */
export function Picture({ together, children }: { together: boolean; children: ReactNode }) {
  const space = useRef<HTMLDivElement>(null), front = useRef<HTMLDivElement>(null);
  const [{ columns, rows, covered }, setSize] = useState({ columns: 0, rows: 0, covered: 0 });
  useLayoutEffect(() => {
    // Even numbers keep the middle of the picture on the edge between two cells.
    const even = (length: number) => 2 * Math.ceil(length / CELL / 2);
    const watch = new ResizeObserver(() => setSize({ columns: even(space.current!.clientWidth), rows: even(space.current!.clientHeight), covered: even(front.current!.clientHeight) }));
    watch.observe(space.current!);
    watch.observe(front.current!);
    return () => watch.disconnect();
  }, []);
  const radius = rows / 2 - 1;
  const meeting = 2 * Math.sqrt(Math.max(0, radius ** 2 - (covered / 2 + SHOWN) ** 2));
  const apart = Math.min(WIDTH - 2 * radius, meeting, columns * 0.55);
  return <div ref={space} className="picture">
    {rows > 0 && <Discs columns={columns} rows={rows} radius={radius} distance={2 * Math.round((together ? apart / 3 : apart) / 2)} cell={CELL} />}
    <div ref={front} className="picture-front">{children}</div>
  </div>;
}
