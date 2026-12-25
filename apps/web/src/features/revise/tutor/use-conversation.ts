import { useCallback } from "react";
import { useApi } from "../../../app/api-context.tsx";
import { useKept } from "../../../app/use-kept.ts";
import { ask, loadPast, newConversation } from "./conversation.ts";
import { joinQuote, tidyQuote } from "./quote.ts";

/**
 * The topic's chat with the tutor. It is kept outside the screen, because writing questions can take minutes:
 * the reply carries on, and is there again, when the student goes to another tab and comes back.
 */
export function useConversation(topic: string) {
  const api = useApi();
  const [conversation, change] = useKept(`tutor/${topic}`, newConversation);
  const askNow = (question: string) => { if (!conversation.pending) void ask(api, topic, question, change); };
  return {
    ...conversation, askNow,
    write: (draft: string) => change((c) => ({ ...c, draft })),
    send: () => {
      const question = joinQuote(conversation.quote, conversation.draft);
      if (!question || conversation.pending) return;
      change((c) => ({ ...c, quote: "", draft: "" }));
      askNow(question);
    },
    load: () => { change((c) => ({ ...c, problem: undefined })); void loadPast(api, topic, conversation.past, change); },
    pickQuote: useCallback((text: string) => change((c) => ({ ...c, quote: tidyQuote(text) })), [change]),
  };
}
