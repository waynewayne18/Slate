import { useStored, type Change } from "../../app/use-kept.ts";

/** Whether only the card is on screen, without anything around it. It stays that way until the student wants the rest back. */
export const useBare = (): [boolean, Change<boolean>] => useStored("flashcards/bare", false);
