import type { Folder, TopicSummary } from "@slate/shared";

/** Every folder with the topics in it, and the topics that are in none. */
export const byFolder = (topics: readonly TopicSummary[], folders: readonly Folder[]) => ({
  filled: folders.map((folder) => ({ folder, topics: topics.filter((t) => t.folder === folder.id) })),
  loose: topics.filter((t) => !folders.some((f) => f.id === t.folder)),
});
