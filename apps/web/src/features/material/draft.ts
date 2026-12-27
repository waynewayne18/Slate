import { useSyncExternalStore } from "react";
import { SnowError, type Api, type Doubt, type ErrorKind } from "@snow/shared";
import type { Problem } from "../../app/problem.ts";
import { headingOf, nameFromFile, nameFromText } from "./names.ts";
import { readFile, whyNot } from "./read-file.ts";

/** One piece of material on its way into a topic. Notes that were typed or pasted are a string. */
export interface Part { id: number; name: string; content: File | string; state: "waiting" | "adding" | "added" | "failed"; why?: string | undefined; /** How long its words are, once it is in. */ characters?: number }

export interface DraftState {
  /** What the student called the topic. Until they do, `suggestedName` stands in. */
  name?: string;
  /** What the student says a new topic is for. It may be empty. */
  purpose: string;
  text: string;
  parts: Part[];
  /** The topic it goes into. A new one is made only once, however often adding is tried. */
  topic?: string;
  busy: boolean;
  /** Everything is in, and the AI is finding out what it is. */
  reading?: boolean;
  problem?: Problem;
}

/** What only the student can say while material goes in. */
export interface Asking {
  /** Whether the AI may read this much new material. */
  go: (characters: number) => Promise<boolean>;
  /** What the material is for, when the AI can't tell. The answer may be empty. */
  purpose: (doubt: Doubt) => Promise<string>;
}

/** An AI that takes longer than this to say whether it knows what the material is isn't waited for. */
const LONGEST_READ_MS = 30_000;

/** Material that is being put together. What went in stays marked as added, so trying again after a failure sends only the rest. */
export class Draft {
  private state: DraftState;
  private lastId = 0;
  private readonly listeners = new Set<() => void>();
  /** Without `into`, sending makes a new topic. */
  constructor(private readonly into?: string) { this.state = this.empty(); }
  private empty(): DraftState { return { purpose: "", text: "", parts: [], busy: false, topic: this.into }; }

  readonly get = () => this.state;
  readonly subscribe = (changed: () => void) => { this.listeners.add(changed); return () => { this.listeners.delete(changed); }; };
  private set(patch: Partial<DraftState>) { this.state = { ...this.state, ...patch }; this.listeners.forEach((changed) => changed()); }
  private part(name: string, content: File | string, why?: string): Part { return { id: ++this.lastId, name, content, state: why ? "failed" : "waiting", why }; }
  private update(id: number, patch: Partial<Part>) { this.set({ parts: this.state.parts.map((p) => (p.id === id ? { ...p, ...patch } : p)) }); }

  rename(name: string) { this.set({ name }); }
  say(purpose: string) { this.set({ purpose }); }
  write(text: string) { this.set({ text }); }
  /** Puts text below what is already written. */
  append(text: string) { this.write([this.state.text.trimEnd(), text].filter(Boolean).join("\n\n")); }
  addFiles(files: readonly File[]) { this.set({ parts: [...this.state.parts, ...files.map((file) => this.part(file.name, file, whyNot(file)))] }); }
  remove(id: number) { this.set({ parts: this.state.parts.filter((p) => p.id !== id) }); }

  /**
   * Adds everything and, if the student agrees, starts preparing it. Without that it is only saved, and the topic's page offers to prepare it.
   * Returns the topic's id, or nothing if some of it needs the student first.
   */
  async send(api: Api, ask: Asking): Promise<string | undefined> {
    const { busy, text, parts } = this.state;
    if (busy) return undefined;
    const typed = text.trim() ? [this.part(nameFromText(text), text)] : [];
    this.set({ busy: true, problem: undefined, text: "", parts: [...typed, ...parts.map((p): Part => (p.state === "failed" ? { ...p, state: "waiting", why: undefined } : p))] });
    try {
      const topic = await this.openTopic(api);
      const problem = await this.sendParts(api, topic);
      if (problem) { this.set({ problem }); return undefined; }
      if (await ask.go(this.state.parts.reduce((n, part) => n + (part.characters ?? 0), 0))) {
        await this.explain(api, topic, ask.purpose);
        // Everything is saved by now. If this fails, the topic's own page says so and offers it again.
        await api.build(topic).catch(() => undefined);
      }
      // What was typed or dropped in the meantime stays for the next go.
      this.state = { ...this.empty(), text: this.state.text, parts: this.state.parts.filter((p) => p.state !== "added") };
      return topic;
    } catch (error) {
      this.set({ problem: { message: (error as Error).message, kind: kindOf(error) } });
      return undefined;
    } finally { this.set({ busy: false, reading: false }); }
  }

  /** The topic can do without an answer, so nothing that goes wrong here stops it. */
  private async explain(api: Api, topic: string, ask: (doubt: Doubt) => Promise<string>): Promise<void> {
    this.set({ reading: true });
    const doubt = await Promise.race([api.doubt(topic).catch(() => null), new Promise<null>((done) => { setTimeout(done, LONGEST_READ_MS, null); })]);
    const purpose = doubt && (await ask(doubt)).trim();
    if (purpose) await api.changeTopic(topic, { purpose }).catch(() => undefined);
  }

  private async openTopic(api: Api): Promise<string> {
    if (this.into) return this.into;
    const name = topicName(this.state).trim(), purpose = this.state.purpose.trim();
    if (this.state.topic) {
      try { return (await api.changeTopic(this.state.topic, { name, purpose })).id; } catch (error) {
        if (kindOf(error) !== "missing") throw error;
        // It was deleted since the last try, and what had been added went with it.
        this.set({ parts: this.state.parts.map((p): Part => ({ ...p, state: "waiting" })) });
      }
    }
    const { id } = await api.createTopic(name);
    this.set({ topic: id });
    if (purpose) await api.changeTopic(id, { purpose });
    return id;
  }

  /** One at a time, so sources keep their order. A part that fails doesn't stop the others. */
  private async sendParts(api: Api, topic: string): Promise<DraftState["problem"]> {
    const failures: (ErrorKind | undefined)[] = [];
    for (let part; (part = this.state.parts.find((p) => p.state === "waiting"));) {
      const { id, name, content } = part;
      this.update(id, { state: "adding" });
      try {
        const { characters } = await (typeof content === "string" ? api.addText(topic, content, name) : api.addFile(topic, await readFile(content)));
        this.update(id, { state: "added", characters });
      } catch (error) {
        failures.push(kindOf(error));
        this.update(id, { state: "failed", why: error instanceof SnowError ? error.message : "It couldn't be read. If it's a folder, add the files inside it." });
      }
    }
    return failures.length ? { message: "Remove what couldn't be added, or try again.", kind: failures.find((kind) => kind === "auth") } : undefined;
  }
}

const kindOf = (error: unknown) => (error instanceof SnowError ? error.kind : undefined);

/** What the topic will be called: what the student typed, or else the name of the first document, or else a heading at the top of the notes. */
export function topicName({ name, parts, text }: Pick<DraftState, "name" | "parts" | "text">): string {
  if (name !== undefined) return name;
  // A picture's name rarely says what it is about.
  const document = parts.find(({ content }) => typeof content !== "string" && !content.type.startsWith("image/"));
  if (document) return nameFromFile(document.name);
  const notes = parts.map(({ content }) => content).find((content) => typeof content === "string") ?? text;
  return headingOf(notes) ?? "";
}

const drafts = new Map<string | undefined, Draft>();
/** The draft for one topic, or for a new one. It is kept for as long as Snow Study is open, so a visit to Settings loses nothing. */
export function draftFor(topic?: string): Draft {
  const draft = drafts.get(topic) ?? new Draft(topic);
  drafts.set(topic, draft);
  return draft;
}
export const useDraft = (draft: Draft): DraftState => useSyncExternalStore(draft.subscribe, draft.get);
