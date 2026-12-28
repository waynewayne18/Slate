import type { Refused } from "@snow/shared";
import { Notice } from "../../ui/index.tsx";
import { PerrySays } from "../../ui/perry/index.tsx";
import "./rewriting.css";

/** Which words can't be used and why. `perry` is what the tutor makes of an attempt to break it. */
export const NotAllowed = ({ refused, perry, children }: { refused: readonly Refused[]; perry?: string | undefined; children: string }) => <Notice role="alert"><div className="not-allowed">
  {perry && <PerrySays mood="cross"><strong>{perry}</strong></PerrySays>}
  <p>{children}</p>
  <ul>{refused.map(({ line, title, why }) => <li key={line + title}>{line && <q dir="auto">{line}</q>}<span><strong>{title}.</strong> {why}</span></li>)}</ul>
</div></Notice>;
