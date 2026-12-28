import type { Amount, Attempt, BuildStatus, Card, CardMarks, ChatMessage, ConnectionInfo, Folder, Learned, Mode, NoteSection, Outline, Perry, Question, QuickfireFrom, Rating, Recall, RecallState, Session, Settings, Source, StudyTime, Topic } from "./domain.ts";

/**
 * Everything the screens can ask for. It is described once and offered twice:
 * `createSnow` in packages/core does the work, and apps/web/src/app/http-api.ts reaches it through the server.
 * Failures are thrown as `SnowError`.
 */
export interface Api {
  topics(): Promise<TopicSummary[]>;
  topic(topic: string): Promise<TopicDetail>;
  createTopic(name: string): Promise<Topic>;
  /** Changes what is given. An empty purpose or folder takes away the one it has. */
  changeTopic(topic: string, change: TopicChange): Promise<Topic>;
  removeTopic(topic: string): Promise<void>;

  folders(): Promise<Folder[]>;
  createFolder(name: string): Promise<Folder>;
  renameFolder(folder: string, name: string): Promise<Folder>;
  /** Its topics stay, outside any folder. */
  removeFolder(folder: string): Promise<void>;

  addText(topic: string, text: string, name?: string): Promise<Source>;
  addFile(topic: string, file: FileData): Promise<Source>;
  /** The words that Snow Study works with. */
  sourceText(topic: string, sourceId: string): Promise<string>;
  /** The file itself, just as it was added. */
  sourceFile(topic: string, sourceId: string): Promise<FileData>;
  /** Keeps the file of a source that has only its words. It has to be the same file, because nothing new is made from it. */
  keepFile(topic: string, sourceId: string, file: FileData): Promise<Source>;
  /** What the AI needs to know about new material before it can tell what to teach from it. Null if it can tell. */
  doubt(topic: string): Promise<Doubt | null>;
  /** Starts turning new material into questions, cards and notes. It returns at once: follow it with `topic`. */
  build(topic: string): Promise<void>;

  cards(topic: string): Promise<Card[]>;
  /** Changes a card's words, or adds a card of the student's own if there is no `id`. */
  saveCard(topic: string, card: CardDraft): Promise<Card>;
  /** Takes it out of use. A session that has it already keeps it. */
  removeCard(topic: string, cardId: string): Promise<void>;
  cardMarks(topic: string): Promise<CardMarks>;
  /** Remembers whether the student knew a card. */
  markCard(topic: string, cardId: string, known: boolean): Promise<void>;
  notes(topic: string): Promise<NoteSection[]>;
  questions(topic: string): Promise<OpenQuestion[]>;
  /** Adds to the cards or questions that are there, and returns how many were added. */
  writeMore(topic: string, more: More): Promise<number>;
  /** Writes what is there again, the way the student asks for, and returns how many came of it. The old ones go only when the new ones are ready. */
  rewrite(topic: string, change: Rewrite): Promise<number>;
  /** Says what a wish would change, and whether it is allowed. Nothing happens yet. */
  planChange(topic: string, wish: string): Promise<ChangePlan>;
  exportCards(topic: string): Promise<FileData>;
  exportNotes(topic: string): Promise<FileData>;

  /** The unfinished session, if there is one. */
  currentSession(topic: string, mode: SessionMode): Promise<Session | null>;
  /** Continues the unfinished session or plans a new one. */
  startSession(topic: string, mode: SessionMode, options?: SessionOptions): Promise<Session>;
  /** Finishes the step that a smart session is at and moves on to the next that isn't done. There is an `attempt` when the answer was marked at once. */
  advance(topic: string, sessionId: string, position: number, answer?: string): Promise<{ session: Session; attempt?: Attempt }>;
  /** Takes a smart session to any step whose answer hasn't been marked. */
  goToStep(topic: string, sessionId: string, position: number): Promise<Session>;
  /** Keeps an answer on a test paper. It can be changed until the paper is handed in. */
  saveAnswer(topic: string, sessionId: string, questionId: string, answer: string): Promise<void>;
  /** Marks everything unmarked and closes the session. If it fails, calling it again carries on. */
  finishSession(topic: string, sessionId: string): Promise<{ session: Session; attempts: Attempt[] }>;

  /** Null if there is nothing to ask yet, as when only what has been `covered` in smart sessions should come up. */
  quickfire(topic: string, from: QuickfireFrom): Promise<OpenQuestion | null>;
  answerQuickfire(topic: string, questionId: string, answer: string): Promise<Attempt>;

  /** What the student has written from memory, the oldest first. */
  recalls(topic: string): Promise<Recall[]>;
  /** Has the AI compare what the student remembers with the topic. The next smart sessions begin with what was missing. */
  checkRecall(topic: string, written: RecallRequest): Promise<Recall>;
  /** For when the student sees it differently from the AI. */
  correctRecall(topic: string, recallId: string, conceptId: string, state: RecallState): Promise<Recall>;

  ratings(topic: string): Promise<Rating[]>;
  /** Saves a rating, changes it, or takes it back with `good: null`. A question or card with a thumbs down doesn't come up again. */
  rate(topic: string, rating: Rate): Promise<void>;

  attempts(topic: string): Promise<Attempt[]>;
  sessions(topic: string): Promise<Session[]>;
  progress(topic: string): Promise<Progress>;

  /** In the order they were started. */
  studyTimes(topic: string): Promise<StudyTime[]>;
  /** Saving one with the same id again takes the place of the first. */
  saveStudyTime(topic: string, time: StudyTime): Promise<void>;
  removeStudyTime(topic: string, id: string): Promise<void>;

  chat(topic: string): Promise<ChatMessage[]>;
  /** Asks Perry, the tutor. The full reply is returned at the end, and `onText` gets it piece by piece. */
  ask(topic: string, text: string, events?: AskEvents): Promise<string>;

  /** How Perry feels. It depends on when the student last studied, in any topic. */
  perry(): Promise<Perry>;
  /** Says that the student has been reading notes or cards, which counts as studying. */
  noteReading(): Promise<void>;

  /** The student's own instructions for the AI, for all topics. */
  snowMd(): Promise<SnowMd>;
  /** Saves them, and has the AI check them against the guidelines before they are used. */
  saveSnowMd(text: string): Promise<SnowMd>;
  /** The lines in snow.md that came from the ratings, the newest last. After enough new ratings this asks the AI for another and adds it. */
  learned(): Promise<Learned[]>;
  /** Takes one of those lines out of snow.md, for good. */
  unlearn(line: string): Promise<SnowMd>;

  settings(): Promise<Settings>;
  saveSettings(change: Partial<Settings>): Promise<Settings>;
  connections(): Promise<ConnectionInfo[]>;
  /** With a `key`, saves it. For a sign-in, returns the page to open; `connections` says when it has worked. */
  connect(connectionId: string, key?: string): Promise<{ url?: string }>;
  disconnect(connectionId: string): Promise<void>;

  /** What kind of copy of Snow Study this is. */
  about(): Promise<About>;
  /** Goes online to see whether there is a newer version of Snow Study, unless a store takes care of that. */
  lookForUpdate(): Promise<Update>;
}

export type SessionMode = Exclude<Mode, "quickfire">;
export interface SessionOptions {
  /** Puts a clock on a new test. */
  minutes?: number;
  /** How many questions a new smart session has. */
  questions?: Amount;
  /** Leaves the unfinished session, whose marks are kept, and plans one in another order. Answers that weren't marked yet are dropped. */
  restart?: boolean;
}
export type CardDraft = Pick<Card, "conceptId" | "front" | "back"> & { id?: string };
export type RecallRequest = Pick<Recall, "categoryId" | "text">;
export type TopicChange = Partial<Pick<Topic, "name" | "purpose" | "folder">>;
/** A question for the student, with answers that seem likely. */
export interface Doubt { question: string; guesses: string[] }
export interface More {
  what: "cards" | "questions";
  /** Without one, the whole topic. */
  categoryId?: string;
  /** What the student wants in particular. Without it, each concept gets a few new ones, and those in the topic's `gaps` go first. */
  request?: string;
}
export interface Rewrite {
  what: "cards" | "questions" | "notes";
  /** Without one, the whole topic. */
  categoryId?: string;
  /** How they should be different. */
  request: string;
}
export type Rate = Omit<Rating, "good"> & { good: boolean | null };
/** Something the student wrote that the guidelines don't allow. */
export interface Refused { line: string; /** Of the guideline. */ title: string; why: string }
export interface ChangePlan {
  /** If there is anything here, nothing else is. */
  refused: Refused[];
  rewrite: Rewrite["what"][];
  summary: string;
  /** What to add to snow.md, so that later work follows the wish too. Can be empty. */
  line: string;
  /** What Perry says to somebody who is trying to break it. */
  perry?: string;
}
export interface SnowMd {
  text: string;
  /** The last text that passed the check, and the only one the AI is given. */
  inUse: string;
  /** Why `text` isn't in use. Known only right after it was checked. */
  refused: Refused[];
  /** What Perry says to somebody who is trying to break it. */
  perry?: string;
}
export interface Coverage { covered: number; total: number }
export interface TopicSummary extends Topic { sources: number; state: BuildStatus["state"]; coverage: Coverage }
export interface TopicDetail extends Topic {
  sources: Source[]; outline: Outline; build: BuildStatus;
  /** How much there is to study with. */
  made: { questions: number; cards: number; notes: number };
  /** Concepts that no question tests. */
  gaps: { categoryId: string; concept: string }[];
}
/** A version of Snow Study that has been published. */
export interface Release {
  version: string;
  /** Says what is new in it. */
  page: string;
  /** The zip that can take the place of this copy, if there is one. */
  download?: string;
}
export interface About { version: string; /** It came from the Microsoft Store, which also keeps it up to date. */ store: boolean }
export interface Update { /** Of this copy. */ version: string; newer?: Release }
export interface FileData { name: string; type: string; data: Uint8Array }
export interface AskEvents { onText?: (chunk: string) => void; onStatus?: (text: string) => void }

/** A question without its answer, so nothing on screen can give it away. */
export type OpenQuestion = Pick<Question, "id" | "type" | "categoryId" | "conceptId" | "marks" | "prompt" | "figure" | "retired"> & { options?: string[] };

export interface MarkTotals { answered: number; awarded: number; max: number }
export interface Progress extends MarkTotals {
  fullMarks: number;
  /** Concepts answered at least once in a smart session. */
  coverage: Coverage;
  byMode: Record<Mode, MarkTotals>;
  categories: { id: string; name: string; concepts: { id: string; name: string; reviewed: boolean; answered: number; /** 0 to 1, recent answers counting most. */ mastery: number }[] }[];
}
