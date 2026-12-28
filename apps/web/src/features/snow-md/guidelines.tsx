import { allowed, guidelines } from "@snow/shared";

/** What a student may ask for, in the same words that the AI checks with. */
export const Guidelines = () => <details className="guidelines"><summary>What you can and can't ask for</summary>
  <div className="guidelines-lists">
    <section><h3>You can change</h3><ul>{allowed.map((what) => <li key={what}>{what}</li>)}</ul></section>
    <section><h3>Guidelines</h3><ol>{guidelines.map(({ title, rule }) => <li key={title}><strong>{title}.</strong> {rule}</li>)}</ol></section>
  </div>
</details>;
