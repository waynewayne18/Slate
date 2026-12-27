import { z } from "zod";
import { ErrorKind } from "./errors.ts";

/** Everything stored on disk or sent over HTTP is described here, once. */

export const Topic = z.object({
  id: z.string(), name: z.string().min(1), createdAt: z.string(),
  /** What the student says the material is for. Whatever the AI writes for the topic goes by it. */
  purpose: z.string().optional(),
  /** The id of the folder it is in. */
  folder: z.string().optional(),
});
export type Topic = z.infer<typeof Topic>;

export const Folder = z.object({ id: z.string(), name: z.string().min(1) });
export type Folder = z.infer<typeof Folder>;

export const Source = z.object({
  id: z.string(), name: z.string(), addedAt: z.string(), characters: z.number(),
  /** What kind of file it was, as a media type. Pasted text has none, and neither has a file from before Snow Study kept them. */
  file: z.string().optional(),
});
export type Source = z.infer<typeof Source>;

export const Concept = z.object({ id: z.string(), name: z.string(), summary: z.string() });
export type Concept = z.infer<typeof Concept>;

export const Category = z.object({ id: z.string(), name: z.string(), concepts: z.array(Concept) });
export type Category = z.infer<typeof Category>;

/** The map of a topic: ordered categories, each holding ordered concepts. */
export const Outline = z.object({
  categories: z.array(Category),
  /** Sources already mapped, so a later build only reads what was added since. */
  sourceIds: z.array(z.string()),
});
export type Outline = z.infer<typeof Outline>;

/** Set when a newer version has taken its place. It stays, because sessions and marks from before point at it, but it doesn't come up again: see `inUse`. */
const retired = z.literal(true).optional();
/** What can still come up, out of a topic's cards or questions. */
export const inUse = <T extends { retired?: true | undefined }>(items: readonly T[]): T[] => items.filter((item) => !item.retired);

export const Card = z.object({
  id: z.string(), conceptId: z.string(), front: z.string(), back: z.string(),
  /** Only a card that teaches all that the questions on this idea ask. Any other holds one fact. */
  ideaId: z.string().optional(),
  retired,
});
export type Card = z.infer<typeof Card>;

export const Figure = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("svg"), svg: z.string(), alt: z.string() }),
  z.object({ kind: z.literal("image"), url: z.string(), alt: z.string(), credit: z.string(), creditUrl: z.string() }),
]);
export type Figure = z.infer<typeof Figure>;

export const MarkPoint = z.object({ point: z.string(), marks: z.number().int().positive() });
export type MarkPoint = z.infer<typeof MarkPoint>;

const questionBase = {
  id: z.string(),
  categoryId: z.string(),
  conceptId: z.string(),
  /** Questions testing the same idea share an ideaId; they are variations of each other. */
  ideaId: z.string(),
  idea: z.string(),
  difficulty: z.enum(["easy", "medium", "hard"]),
  marks: z.number().int().positive(),
  prompt: z.string(),
  figure: Figure.optional(),
  modelAnswer: z.string(),
  retired,
};
export const McqQuestion = z.object({ ...questionBase, type: z.literal("mcq"), options: z.array(z.string()).min(3), answerIndex: z.number().int().nonnegative() });
export const WrittenQuestion = z.object({ ...questionBase, type: z.literal("written"), markScheme: z.array(MarkPoint).min(1) });
export const Question = z.discriminatedUnion("type", [McqQuestion, WrittenQuestion]);
export type Question = z.infer<typeof Question>;
export type McqQuestion = z.infer<typeof McqQuestion>;
export type WrittenQuestion = z.infer<typeof WrittenQuestion>;

export const Mode = z.enum(["smart", "quickfire", "test"]);
export type Mode = z.infer<typeof Mode>;

export const PointResult = z.object({ point: z.string(), awarded: z.number(), max: z.number(), reason: z.string() });
export type PointResult = z.infer<typeof PointResult>;

export const Attempt = z.object({
  id: z.string(), questionId: z.string(), conceptId: z.string(), mode: Mode, at: z.string(),
  answer: z.string(), awarded: z.number(), max: z.number(), points: z.array(PointResult), feedback: z.string(),
  modelAnswer: z.string(),
  /** Multiple choice only: the right option. */
  answerIndex: z.number().optional(),
});
export type Attempt = z.infer<typeof Attempt>;

export const Step = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("card"), cycle: z.number(), cardId: z.string() }),
  z.object({ kind: z.literal("question"), cycle: z.number(), questionId: z.string(), purpose: z.enum(["new", "recall", "final"]) }),
]);
export type Step = z.infer<typeof Step>;

/** The full plan is saved with the position and answers, so a session resumes exactly where it stopped. */
export const Session = z.object({
  id: z.string(), mode: z.enum(["smart", "test"]), startedAt: z.string(), finishedAt: z.string().optional(),
  /** Only a timed test has this. */
  endsAt: z.string().optional(),
  cycles: z.number(), steps: z.array(Step), position: z.number().int().nonnegative(),
  /** What the student has written, by question id. An answer can wait here to be marked later. */
  answers: z.record(z.string(), z.string()),
  attemptIds: z.array(z.string()),
});
export type Session = z.infer<typeof Session>;

export const NoteBlock = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("paragraph"), text: z.string() }),
  z.object({ kind: z.literal("bullets"), items: z.array(z.string()) }),
  z.object({ kind: z.literal("example"), text: z.string() }),
  z.object({ kind: z.literal("code"), text: z.string() }),
  /** Strengthens the explanation but is not in the student's material. */
  z.object({ kind: z.literal("added"), text: z.string(), sourceTitle: z.string().optional(), sourceUrl: z.string().optional() }),
]);
export type NoteBlock = z.infer<typeof NoteBlock>;

export const NoteSection = z.object({
  categoryId: z.string(), title: z.string(), conceptIds: z.array(z.string()), blocks: z.array(NoteBlock),
  /** Related to the topic but outside what the material covers. Shown below the direct content. */
  related: z.array(z.object({ text: z.string(), sourceTitle: z.string().optional(), sourceUrl: z.string().optional() })),
});
export type NoteSection = z.infer<typeof NoteSection>;

/** A thumb up or down from the student. For notes, the id is that of the category. */
export const Rating = z.object({
  what: z.enum(["questions", "cards", "notes"]), id: z.string(), good: z.boolean(),
  /** Only with a thumbs down. */
  why: z.enum(["easy", "hard", "vague", "wrong", "outside"]).optional(),
});
export type Rating = z.infer<typeof Rating>;

/** One go with the timer or the stopwatch. */
export const StudyTime = z.object({
  id: z.string(), kind: z.enum(["timer", "stopwatch"]), startedAt: z.string(),
  /** How long was studied, without the pauses. */
  seconds: z.number().int().positive(),
  /** How many seconds the timer was set for. */
  length: z.number().int().positive().optional(),
});
export type StudyTime = z.infer<typeof StudyTime>;

/** What the tutor in the Revise tab is called. */
export const TUTOR = "Perry";

/** Sad after a long time without studying, glad when that is over, cross after a trick. The others come along by themselves. */
export const Mood = z.enum(["calm", "sad", "glad", "cross", "happy", "excited", "sleepy", "grumpy", "silly", "cool"]);
export type Mood = z.infer<typeof Mood>;
/** How the tutor feels right now, and a line about it unless there is nothing to say. */
export interface Perry { mood: Mood; says?: string }

export const ChatMessage = z.object({ role: z.enum(["user", "assistant"]), text: z.string(), at: z.string() });
export type ChatMessage = z.infer<typeof ChatMessage>;

export const BuildStatus = z.object({
  state: z.enum(["idle", "running", "done", "failed"]), step: z.string(), done: z.number(), total: z.number(),
  /** A guess that changes as parts get done. Only a running build has one. */
  secondsLeft: z.number().optional(),
  error: z.string().optional(),
  /** What sort of failure it was. Without one it was a bug. */
  kind: ErrorKind.optional(),
});
export type BuildStatus = z.infer<typeof BuildStatus>;

/** A pair of colours: what is learned, then what is still ahead. Snow Study's screens have the tones of each in palettes.css. */
export const Colors = z.enum(["pink-blue", "orange-violet", "green-purple", "mint-indigo", "coral-teal", "gold-blue", "cherry-darkred", "cherry-sky", "darkred-gold"]);
export type Colors = z.infer<typeof Colors>;

/** A number of questions, or all there are. */
export const Amount = z.union([z.literal("all"), z.number().int().positive().max(1000)]);
export type Amount = z.infer<typeof Amount>;

export const QuickfireFrom = z.enum(["covered", "all"]);
export type QuickfireFrom = z.infer<typeof QuickfireFrom>;

export const Settings = z.object({
  /** The id of a connection from `ConnectionInfo`. Empty until the student picks one. */
  connection: z.string(),
  /** The chosen model for each connection id. */
  models: z.record(z.string(), z.string()),
  theme: z.enum(["light", "dark"]),
  colors: Colors,
  showMarks: z.enum(["immediately", "at-end"]),
  sidebarLocked: z.boolean(),
  /** The bar on the right, with the questions or cards of a tab. */
  listLocked: z.boolean(),
  /** How many questions a smart session has. */
  smartQuestions: Amount,
  /** What quickfire asks about: what smart sessions have covered, or everything. */
  quickfireFrom: QuickfireFrom,
  /** Whether Snow Study says how long new material is before the AI reads it. */
  tokenWarning: z.boolean(),
  topicView: z.enum(["grid", "list"]),
  /** The ids of folders whose topics are hidden. */
  closedFolders: z.array(z.string()),
  /** Whether the stopwatch stops by itself once nothing has been touched in Snow Study for a while. */
  stopWhenAway: z.boolean(),
  /** Whether the timer plays a sound at its end. */
  timerSound: z.boolean(),
  /** Whether Snow Study may go online by itself, when it opens, to look for a new version. */
  lookForUpdates: z.boolean(),
  /** Whether the AI reads its new questions once more before the student sees them. It costs extra tokens. */
  checkQuestions: z.boolean(),
  /** Whether there are thumbs beside questions, cards and notes, and the AI learns from them. */
  ratings: z.boolean(),
  /** Whether the AI may suggest lines for snow.md when it sees a pattern in the ratings. */
  suggestions: z.boolean(),
  /** Messages that are shown once and have been read. */
  dismissed: z.array(z.string()),
});
export type Settings = z.infer<typeof Settings>;
export const defaultSettings: Settings = { connection: "", models: {}, theme: "dark", colors: "pink-blue", showMarks: "immediately", sidebarLocked: false, listLocked: false, smartQuestions: 20, quickfireFrom: "covered", tokenWarning: true, topicView: "grid", closedFolders: [], stopWhenAway: true, timerSound: true, lookForUpdates: false, checkQuestions: false, ratings: true, suggestions: true, dismissed: [] };

/** Credits that pay for the AI, bought in Snow Study itself. */
export const Credits = z.object({
  left: z.number(),
  /** What it takes to prepare a thousand words of material, roughly. */
  perThousandWords: z.number(),
  /** Payments are pretend, for trying it out. */
  pretend: z.boolean(),
  /** The price has VAT in it and is in pence. */
  packs: z.array(z.object({ id: z.string(), name: z.string(), pence: z.number().int() })),
});
export type Credits = z.infer<typeof Credits>;

/** One way of reaching an AI, as the Settings page shows it. */
export const ConnectionInfo = z.object({
  id: z.string(), name: z.string(), about: z.string(),
  /** sign-in: a browser sign-in. key: a pasted API key. installed: another program on this computer, already signed in. credits: paid for in Snow Study. */
  setup: z.enum(["sign-in", "key", "installed", "credits"]),
  ready: z.boolean(),
  /** What is missing, or which account is in use. */
  detail: z.string(),
  /** A sign-in page is open in the browser and isn't finished yet. */
  waiting: z.boolean().optional(),
  /** A program it needs is being downloaded. How much has arrived, from 0 to 1. */
  fetching: z.number().optional(),
  /** It spends a plan the student already has. `usageUrl` is where they can see and limit that. */
  plan: z.object({ name: z.string(), usageUrl: z.string() }).optional(),
  /** Only with the setup "credits", once their server has answered. */
  credits: Credits.optional(),
  /** It can be used without paying. `gives` is how far that goes, and `steps` is what someone without an account does before they connect. */
  free: z.object({ gives: z.string(), steps: z.array(z.object({ label: z.string(), url: z.string() })) }).optional(),
  /** The page where a student gets what is missing, such as a key. */
  help: z.object({ label: z.string(), url: z.string() }).optional(),
  models: z.array(z.object({ id: z.string(), name: z.string() })),
});
export type ConnectionInfo = z.infer<typeof ConnectionInfo>;
