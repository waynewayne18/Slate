import type { Mood } from "@snow/shared";

/** What a mood sounds like. The words are Snow Study's own, so a mood costs nothing to show. */
export interface Lines { /** For the student to read. One is picked. */ says: readonly string[]; /** For the AI that speaks as Perry. */ feels: string }

export const LINES: Readonly<Record<Exclude<Mood, "calm">, Lines>> = {
  sad: { feels: "sad, because the student hasn't studied for a while, and relieved that they are here now", says: [
    "It's been {days} days. I missed you.",
    "{days} days without a question. The flashcards aren't much for conversation.",
    "I kept your place for {days} days. One quick question would cheer me up.",
  ] },
  glad: { feels: "very glad, because the student is back after a long time away", says: ["You're back! That's much better.", "There you are! I knew you'd come back."] },
  cross: { feels: "still a little cross, all in fun, because the student tried to trick you just now", says: ["I'm still a bit cross. A proper question would help.", "Hmph. I saw what you did."] },
  happy: { feels: "cheerful", says: ["Today is a good day to know things.", "I polished all my pixels this morning.", "I like it when you're here."] },
  excited: { feels: "excited about everything", says: ["Ooh, ooh! Ask me something!", "I've had an idea for a question and it's a GOOD one!"] },
  sleepy: { feels: "sleepy", says: ["I'm awake. I was resting my eyes.", "Five more minutes... no, I'm up. I'm up."] },
  grumpy: { feels: "a bit grumpy about nothing in particular, but never with the student", says: ["Somebody left a semicolon in my bed.", "I'm not grumpy. This is just my face today."] },
  silly: { feels: "silly", says: ["I tried to eat a flashcard. Two sides, no filling.", "What's a pixel's favourite dance? The square dance."] },
  cool: { feels: "effortlessly cool", says: ["Found these glasses. I'm unstoppable now.", "Too cool for school. Not too cool for revision."] },
};
