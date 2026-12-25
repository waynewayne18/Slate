import type { CSSProperties } from "react";
import { formatCount } from "../../app/format.ts";
import { outOf, total, type Total } from "../../ui/question/index.tsx";

/** This sitting so far: a block for each answer, filled as far as its marks. */
export function Run({ run }: { run: readonly Total[] }) {
  const full = run.filter((r) => r.awarded === r.max).length, none = run.filter((r) => r.awarded === 0).length;
  return <div className="quickfire-run">
    <p><strong className="pixel">{outOf(total(run))}</strong> <span className="soft">from {formatCount(run.length, "answer")}</span></p>
    <div className="quickfire-blocks" role="img" aria-label={`${full} with full marks, ${run.length - full - none} with some, ${none} with none`}>{run.map((r, i) => <i key={i} className={r.awarded === r.max ? "full" : undefined} style={{ "--share": r.awarded / r.max } as CSSProperties} />)}</div>
  </div>;
}
