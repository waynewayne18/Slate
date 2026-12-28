import { SnowError } from "@snow/shared";
import type { FastifyRequest } from "fastify";
import { z } from "zod";

/** Topics, folders, categories, questions and sessions. Topic ids can be in any alphabet. */
export const Id = z.string().regex(/^[\p{L}\p{M}\p{N}-]+$/u).max(200);
const TopicPath = z.object({ topic: Id });
const FolderPath = z.object({ folder: Id });
const SourcePath = z.object({ topic: Id, source: Id });
const StudyTimePath = z.object({ topic: Id, time: Id });
const CardPath = z.object({ topic: Id, card: Id });
const RecallPath = z.object({ topic: Id, recall: Id });
const SessionPath = z.object({ topic: Id, session: Id });

/** A schema's own messages are for the student. Anything else that fails is a mistake in the screens, so it gets a general one. */
export function check<T extends z.ZodType>(schema: T, value: unknown): z.infer<T> {
  const checked = schema.safeParse(value, { error: () => "Snow Study didn't understand that. Reload the page, then try again." });
  if (!checked.success) throw new SnowError(checked.error.issues[0]!.message, "invalid");
  return checked.data;
}
export const topicOf = (request: FastifyRequest) => check(TopicPath, request.params).topic;
export const folderOf = (request: FastifyRequest) => check(FolderPath, request.params).folder;
export const sourceOf = (request: FastifyRequest) => check(SourcePath, request.params);
export const studyTimeOf = (request: FastifyRequest) => check(StudyTimePath, request.params);
export const cardOf = (request: FastifyRequest) => check(CardPath, request.params);
export const recallOf = (request: FastifyRequest) => check(RecallPath, request.params);
export const sessionOf = (request: FastifyRequest) => check(SessionPath, request.params);
