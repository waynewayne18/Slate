import type { Api } from "@snow/shared";
import { drawing } from "../sample.ts";
import { createPreview, type Contents } from "../preview.ts";
import { previewConnections } from "../connections.ts";
import { awkward } from "./ai.ts";
import { pretendConnections } from "./connections.ts";
import { hard, many, stopping } from "./topics.ts";

const photo = `data:image/svg+xml,${encodeURIComponent(drawing(1600, 900, "", ["#ff4fa0", "#3d8bff", "#000", "#a5a5b5"].map((colour, i) => `<rect x="${i * 400}" width="400" height="900" fill="${colour}"/>`).join("")).svg)}`;
const findImage = async () => ({ url: photo, credit: "A. Photographer with a long name, CC BY-SA 4.0, via Wikimedia Commons", creditUrl: "https://example.org/photo" });

/**
 * A test bench for Snow Study's screens, on the preview's dev server only. The part of the address before the # picks what it shows:
 * ?topics=0, 1, 40 or hard, and ?ai=none, ready or slow. Typing "fail" as an answer or in the chat makes the AI fail.
 */
export async function openBench(contents: Contents, address: URLSearchParams): Promise<Api> {
  const topics = address.get("topics"), ai = address.get("ai");
  const { samples, pace, preparing = [] } = contents;
  const shown = topics === "hard" ? hard : topics === "40" ? [...samples, ...many] : topics ? samples.slice(0, Number(topics)) : samples;
  const api = await createPreview({
    samples: shown, preparing: topics === "hard" ? stopping : topics ? [] : preparing,
    pace: { ...pace, ...(topics === "hard" ? { part: 0 } : {}), ...(ai === "slow" ? { mark: 3_500, word: 120 } : {}) }, findImage,
    connections: (pretend) => (ai === "none" || ai === "ready" ? pretendConnections : previewConnections)(awkward(pretend), ai === "ready"),
  });
  if (topics === "hard") {
    // A paper handed in without an answer.
    const { id } = (await api.topics()).find((t) => t.name === "Hard cases for questions")!;
    await api.finishSession(id, (await api.startSession(id, "test")).id);
    await api.createTopic("Empty topic");
    await api.addText((await api.createTopic("Not prepared yet")).id, "Some notes that nobody has asked Snow Study to prepare.", "Notes.txt");
  }
  if (ai === "none" || ai === "ready") await api.saveSettings({ connection: ai === "ready" ? "chatgpt" : "" });
  return api;
}
