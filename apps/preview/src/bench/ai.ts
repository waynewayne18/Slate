import type { AiProvider } from "@snow/core";
import { SnowError, TUTOR } from "@snow/shared";
import { CHATTY, NOT_ASKED, STOPS_LATE, STOPS_SOON } from "./topics.ts";

const QUESTIONS = "Write exam questions";
const UNREACHABLE = "Your AI can't be reached. Check your connection and try again.";
const MARKDOWN = `Here is a comparison, with everything that a reply can hold.

| | TCP | UDP |
|---|---|---|
| Connection | Needed first | None |
| Lost data | Sent again | Stays lost |
| Typical use | Web pages, email, file transfer and anything else that has to arrive whole | Calls and DNS |

1. The client sends **SYN**.
2. The server replies with *SYN-ACK*.
   - It carries the server's own sequence number.
   - Without it, \`connect()\` keeps waiting.
3. The client sends ACK.

\`\`\`python
import socket

connection = socket.create_connection(("example.org", 443), timeout=5)  # this line is long enough to need scrolling sideways
\`\`\`

> A quotation, with a link to the [standard](https://www.rfc-editor.org/rfc/rfc9293).

So ∀x ∈ S, x² ≥ 0, and that is all there is to it.`;

/** Adds what other screens need to see: calls that fail, builds that stop, a concept without questions, and replies full of Markdown. */
export function awkward(ai: AiProvider): AiProvider {
  let refused = 0;
  return {
    generate: async (request) => {
      const { prompt, material = "", schema } = request;
      if (/"studentAnswer":\s*"fail"/i.test(prompt)) throw new SnowError(UNREACHABLE, "unavailable");
      if (material.includes(`${STOPS_SOON}.pdf`)) throw new SnowError("Your sign-in has ended. Sign in again on the Your AI page.", "auth");
      if (prompt.includes(`"${STOPS_LATE}"`) && !prompt.startsWith(QUESTIONS)) throw new SnowError("You've reached your plan's limit. Carry on after it resets at 18:00.", "limit");
      // The builder tries this one again by itself. It has to be left out then too, to be seen.
      if (prompt.startsWith(QUESTIONS) && prompt.split("\n\n")[0]!.split("\n").length === 2 && prompt.includes(`\n- ${NOT_ASKED}:`) && !refused++) return schema.parse({ ideas: [] });
      return ai.generate(request);
    },
    text: async (request) => {
      if (request.prompt.toLowerCase().endsWith(`student: fail\n\nreply as ${TUTOR.toLowerCase()}.`)) throw new SnowError(UNREACHABLE, "unavailable");
      if (request.web || !request.system.includes(CHATTY)) return ai.text(request);
      request.onText?.(MARKDOWN);
      return MARKDOWN;
    },
  };
}
