import { memo } from "react";
import Markdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { OutsideLink } from "../../../ui/outside-link.tsx";

const plugins = [remarkGfm];
/** Raw HTML is shown as the text it is, which is react-markdown's own way. A picture could tell its owner who is reading, so only its description is kept. */
const components: Components = {
  a: ({ href, children }) => <OutsideLink href={href}>{children}</OutsideLink>,
  img: ({ alt }) => alt,
  table: ({ children }) => <div className="tutor-table"><table>{children}</table></div>,
};

/** What the tutor said, written in Markdown. */
export const Reply = memo(function Reply({ text }: { text: string }) {
  return <div className="tutor-reply"><Markdown remarkPlugins={plugins} components={components}>{text}</Markdown></div>;
});
