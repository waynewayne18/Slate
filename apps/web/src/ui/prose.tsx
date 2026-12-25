import { Fragment } from "react";

/** Text from the study content, in any language: plain paragraphs, with ``` fences and `short code`. */
export function Prose({ text, className }: { text: string; className?: string }) {
  const parts = text.split(/```[^\n`]*\n([\s\S]*?)```/);
  return <div className={className ? `prose ${className}` : "prose"}>{parts.map((part, i) => i % 2 ? <pre key={i}><code>{part.replace(/\n$/, "")}</code></pre> : part.trim() ? <p key={i} dir="auto"><Inline text={part.trim()} /></p> : null)}</div>;
}

/** The same without blocks, for places that hold one line, such as an answer option. */
export function Inline({ text }: { text: string }) {
  return text.split(/`([^`\n]+)`/).map((part, i) => i % 2 ? <code key={i}>{part}</code> : <Fragment key={i}>{part}</Fragment>);
}
