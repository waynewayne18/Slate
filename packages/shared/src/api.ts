import type { Attempt, BuildStatus, Card, ChatMessage, ConnectionInfo, Mode, NoteSection, Outline, Question, Session, Settings, Source, Topic } from "./domain.ts";

/**
 * Everything the screens can ask for. It is described once and offered twice:
 * `createSlate` in packages/core does the work, and apps/web/src/app/http-api.ts reaches it through the server.
 * Failures are thrown as `SlateError`.
 */
export interface Api {
  topics(): Promise<TopicSummary[]>;
  topic(topic: string): Promise<TopicDetail>;
  createTopic(name: string): Promise<Topic>;
  renameTopic(topic: string, name: string): Promise<Topic>;
  removeTopic(topic: string): Promise<void>;

  addText(topic: string, text: string, name?: string): Promise<Source>;
  addFile(topic: string, file: FileData): Promise<Source>;
  /** The words that Slate works with. */
  sourceText(topic: string, sourceId: string): Promise<string>;
  /** The file itself, just as it was added. */
  sourceFile(topic: string, sourceId: string): Promise<FileData>;
  /** Keeps the file of a source that has only its words. It has to be the same file, because nothing new is made from it. */
  keepFile(topic: string, sourceId: string, file: FileData): Promise<Source>;
  /** Starts turning new material into questions, cards and notes. It returns at once: follow it with `topic`. */
  build(topic: string): Promise<void>;

  cards(topic: string): Promise<Card[]>;
  notes(topic: string): Promise<NoteSection[]>;
  questions(topic: string): Promise<OpenQuestion[]>;
  /** Writes what the `request` asks for, or without one, more variations for the topic's `gaps`. Returns how many were added. */
  moreQuestions(topic: string, categoryId: string, request?: string): Promise<number>;
  exportCards(topic: string): Promise<FileData>;
  exportNotes(topic: string): Promise<FileData>;

  /** The unfinished session, if there is one. */
  currentSession(topic: string, mode: SessionMode): Promise<Session | null>;
  /** Continues the unfinished session or plans a new one. `minutes` puts a clock on a new test. */
  startSession(topic: string, mode: SessionMode, minutes?: number): Promise<Session>;
  /** Moves a smart session past the step at `position`. There is an `attempt` when the answer was marked at once. */
  advance(topic: string, sessionId: string, position: number, answer?: string): Promise<{ session: Session; attempt?: Attempt }>;
  /** Moves a smart session past all the cards that come before its next question. */
  skipCards(topic: string, sessionId: string, position: number): Promise<Session>;
  /** Keeps an answer on a test paper. It can be changed until the paper is handed in. */
  saveAnswer(topic: string, sessionId: string, questionId: string, answer: string): Promise<void>;
  /** Marks everything unmarked and closes the session. If it fails, calling it again carries on. */
  finishSession(topic: string, sessionId: string): Promise<{ session: Session; attempts: Attempt[] }>;

  /** Null until something has been covered in a smart session. */
  quickfire(topic: string): Promise<OpenQuestion | null>;
  answerQuickfire(topic: string, questionId: string, answer: string): Promise<Attempt>;

  attempts(topic: string): Promise<Attempt[]>;
  sessions(topic: string): Promise<Session[]>;
  progress(topic: string): Promise<Progress>;

  chat(topic: string): Promise<ChatMessage[]>;
  /** Asks Perry, the tutor. The full reply is returned at the end, and `onText` gets it piece by piece. */
  ask(topic: string, text: string, events?: AskEvents): Promise<string>;

  settings(): Promise<Settings>;
  saveSettings(change: Partial<Settings>): Promise<Settings>;
  connections(): Promise<ConnectionInfo[]>;
  /** With a `key`, saves it. For a sign-in, returns the page to open; `connections` says when it has worked. */
  connect(connectionId: string, key?: string): Promise<{ url?: string }>;
  disconnect(connectionId: string): Promise<void>;

  /** Goes online to see whether there is a newer version of Slate. */
  lookForUpdate(): Promise<Update>;
}

export type SessionMode = Exclude<Mode, "quickfire">;
export interface Coverage { covered: number; total: number }
export interface TopicSummary extends Topic { sources: number; state: BuildStatus["state"]; coverage: Coverage }
export interface TopicDetail extends Topic {
  sources: Source[]; outline: Outline; build: BuildStatus;
  /** Ideas that the question bank has too few variations of, and concepts that it doesn't test at all. */
  gaps: { categoryId: string; idea: string }[];
}
/** A version of Slate that has been published. */
export interface Release {
  version: string;
  /** Says what is new in it. */
  page: string;
  /** The zip that can take the place of this copy, if there is one. */
  download?: string;
}
export interface Update { /** Of this copy. */ version: string; newer?: Release }
export interface FileData { name: string; type: string; data: Uint8Array }
export interface AskEvents { onText?: (chunk: string) => void; onStatus?: (text: string) => void }

/** A question without its answer, so nothing on screen can give it away. */
export type OpenQuestion = Pick<Question, "id" | "type" | "categoryId" | "conceptId" | "marks" | "prompt" | "figure"> & { options?: string[] };

export interface MarkTotals { answered: number; awarded: number; max: number }
export interface Progress extends MarkTotals {
  fullMarks: number;
  /** Concepts answered at least once in a smart session. */
  coverage: Coverage;
  byMode: Record<Mode, MarkTotals>;
  categories: { id: string; name: string; concepts: { id: string; name: string; reviewed: boolean; answered: number; /** 0 to 1, recent answers counting most. */ mastery: number }[] }[];
}
