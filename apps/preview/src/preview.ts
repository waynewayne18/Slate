import { ContentBuilder, createSlate, MemoryFiles, TopicStore, type Connections, type FindImage } from "@slate/core";
import { seeded } from "@slate/engine";
import { SlateError, type Api, type FileData } from "@slate/shared";
import { PREVIEW, previewConnections } from "./connections.ts";
import { playDiary } from "./diary.ts";
import { PreviewAi, type Pace } from "./preview-ai.ts";
import { sourceText, type Sample } from "./sample.ts";

const DAY = 86_400_000, MINUTE = 60_000;
export interface Contents {
  samples: Sample[];
  /** Still being prepared when the page opens. */
  preparing?: Sample[];
  pace: Pace;
  connections?: (ai: PreviewAi) => Connections;
  findImage?: FindImage;
}

/** The real core on files kept in memory. Each sample is prepared by the real builder, and its diary is played through the real app. */
export async function createPreview({ samples, preparing = [], pace, connections = previewConnections, findImage = async () => undefined }: Contents): Promise<Api> {
  let past: number | undefined;
  const now = () => past ?? Date.now(), random = seeded(25);
  const pretend = new PreviewAi([...samples, ...preparing]), wired = connections(pretend), files = new MemoryFiles();
  const api = createSlate({ files, findImage, random, now, readUpload, connections: wired, makePdf: async () => inApp("PDF"), findRelease: async () => undefined, version: "0.1.0" });
  await api.saveSettings({ connection: PREVIEW });

  const builder = new ContentBuilder({ store: new TopicStore(files, now), getProvider: () => wired.open(PREVIEW), findImage, random, now });
  const clock = { now, set: (time: number) => { past = time; }, pass: (ms: number) => { past = now() + ms; } };
  const addSources = async (topic: string, { categories }: Sample, names = categories.map((c) => c.name)) => {
    for (const category of categories.filter((c) => names.includes(c.name))) await api.addText(topic, sourceText(category), category.source);
  };
  const folderCalled = async (name: string) => (await api.folders()).find((f) => f.name === name) ?? api.createFolder(name);
  for (const sample of samples) {
    clock.set(Date.now() - (sample.diary ? 15 : 1) * DAY);
    const { id } = await api.createTopic(sample.name);
    if (sample.folder) await api.changeTopic(id, { folder: (await folderCalled(sample.folder)).id });
    const add = async (names?: string[]) => { await addSources(id, sample, names); await builder.start(id); };
    if (sample.diary) await playDiary({ api, clock, random, add }, id, sample);
    else await add();
  }
  clock.set(Date.now() - 4 * MINUTE);
  const unfinished: string[] = [];
  for (const sample of preparing) {
    const { id } = await api.createTopic(sample.name);
    await addSources(id, sample);
    unfinished.push(id);
  }
  past = undefined;
  pretend.pace = { ...pace };
  for (const id of unfinished) await api.build(id);
  // A shared page isn't allowed to save files, and the browser wouldn't say so.
  return { ...api, exportCards: async () => inApp("file") };
}
const inApp = (what: string): never => { throw new SlateError(`The app saves the ${what} on your computer. The preview can't.`, "unavailable"); };

/** Text files are kept as they are. Opening the rest is the server's work. */
async function readUpload({ data }: FileData): Promise<{ text: string; type: string }> {
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(data);
    if (!text.includes("\0")) return { text, type: "text/plain" };
  } catch { /* It isn't text. */ }
  throw new SlateError("The preview only opens plain text files. The app opens PDF, Word and PowerPoint files and pictures too.", "invalid");
}
