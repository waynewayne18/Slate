import type { ConnectionInfo, Figure, FileData, NoteSection, Release } from "@snow/shared";
import type { z } from "zod";

/** What the core needs from outside. Each app supplies its own, so nothing in here knows about disks, networks or AI companies. */

/** Files under one root, almost all of them text. Paths use "/" and can't leave the root. */
export interface Files {
  read(path: string): Promise<string | undefined>;
  write(path: string, text: string): Promise<void>;
  append(path: string, text: string): Promise<void>;
  readBytes(path: string): Promise<Uint8Array | undefined>;
  writeBytes(path: string, data: Uint8Array): Promise<void>;
  /** The names directly inside a folder, sorted. A missing folder is empty. */
  list(folder: string): Promise<string[]>;
  remove(folder: string): Promise<void>;
}

export interface ImageInput { mediaType: "image/png" | "image/jpeg" | "image/webp" | "image/gif"; data: Uint8Array }

export interface AiRequest {
  system: string;
  /** Stable text (the study material) goes first, so providers that cache can reuse it. */
  material?: string;
  prompt: string;
  effort?: "low" | "medium" | "high";
  /** The student's snow.md goes along with it. The core adds that itself, so a provider never sees this. */
  customisable?: boolean;
}
export interface TextRequest extends AiRequest {
  /** The model may search the web, and is asked to give URLs. */
  web?: boolean;
  images?: ImageInput[];
  onText?: (chunk: string) => void;
}

export interface AiProvider {
  /** How many requests it can work on at the same time. Without this it gets a few. */
  readonly atOnce?: number;
  /** A reply that matches `schema`. */
  generate<T extends z.ZodType>(request: AiRequest & { schema: T }): Promise<z.infer<T>>;
  text(request: TextRequest): Promise<string>;
}
export type GetProvider = () => Promise<AiProvider>;

/** The ways this copy of Snow Study can reach an AI. */
export interface Connections {
  list(): Promise<ConnectionInfo[]>;
  connect(id: string, key?: string): Promise<{ url?: string }>;
  disconnect(id: string): Promise<void>;
  /** For a connection with credits: gives the page to pay for a pack, and the code that the credits belong to. */
  buy(id: string, pack: string): Promise<{ url: string }>;
  creditsCode(id: string): Promise<{ code: string }>;
  /** Without a `model`, the connection's first one. */
  open(id: string, model?: string): Promise<AiProvider>;
}

export type FoundImage = Omit<Extract<Figure, { kind: "image" }>, "kind" | "alt">;
export type FindImage = (phrase: string) => Promise<FoundImage | undefined>;

/** Turns an uploaded file into text, and says what kind of file it is, going by what is in it. Pictures need an AI. */
export type ReadUpload = (file: FileData, getProvider: GetProvider) => Promise<{ text: string; type: string }>;
/** The version of Snow Study that was published last. */
export type FindRelease = () => Promise<Release | undefined>;
export type MakePdf = (title: string, notes: NoteSection[]) => Promise<Uint8Array>;
