import { allowed, guidelines, type Refused } from "@slate/shared";
import { Notice } from "../../ui/index.tsx";
import { PerrySays } from "../../ui/perry/index.tsx";

/** What a student may ask for, in the same words that the AI checks with. */
export const Guidelines = () => <details className="guidelines"><summary>What you can and can't ask for</summary>
  <div className="guidelines-lists">
    <section><h3>You can change</h3><ul>{allowed.map((what) => <li key={what}>{what}</li>)}</ul></section>
    <section><h3>Guidelines</h3><ol>{guidelines.map(({ title, rule }) => <li key={title}><strong>{title}.</strong> {rule}</li>)}</ol></section>
  </div>
</details>;

/** Which words can't be used and why. `perry` is what the tutor makes of an attempt to break it. */
export const NotAllowed = ({ refused, perry, children }: { refused: readonly Refused[]; perry?: string | undefined; children: string }) => <Notice role="alert"><div className="not-allowed">
  {perry && <PerrySays mood="cross"><strong>{perry}</strong></PerrySays>}
  <p>{children}</p>
  <ul>{refused.map(({ line, title, why }) => <li key={line + title}>{line && <q dir="auto">{line}</q>}<span><strong>{title}.</strong> {why}</span></li>)}</ul>
</div></Notice>;
