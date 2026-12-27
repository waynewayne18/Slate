import type { Mood } from "@snow/shared";

/** One thing Perry says while playing against the student, and the face that goes with it. */
export interface Line { mood: Mood; says: string }
const line = (mood: Mood, says: string): Line => ({ mood, says });

/**
 * Perry as an opponent: a show-off who trash talks when ahead, says it was never serious when behind, and is a bad loser with a good heart.
 * It is about the game and never about the student, and it leaves studying out of it.
 */
export const BANTER = {
  start: [
    line("cool", "I'll go easy on you. That's a lie."),
    line("happy", "Ah, my next victory. Hello."),
    line("excited", "I've been warming up since you installed me."),
    line("cool", "First to seven. I've already picked my winning pose."),
  ],
  /** Perry has just scored and is ahead. */
  ahead: [
    line("cool", "Did you mean to do that?"),
    line("happy", "Another one for the Perry museum."),
    line("silly", "I did that one with my eyes shut."),
    line("cool", "The paddle is the long thing on the left. In case that helps."),
    line("happy", "I'd say good try, but I was watching."),
    line("silly", "Is your paddle switched on?"),
    line("cool", "I'm not even using my good arm."),
    line("happy", "Were you waving at the ball?"),
  ],
  /** Perry has just scored and is far ahead. */
  farAhead: [
    line("sleepy", "Wake me up when it's my turn. Oh, it's always my turn."),
    line("cool", "I'm running out of ways to be brilliant."),
    line("silly", "I might play the next one upside down."),
    line("sleepy", "I had a little nap during that one."),
    line("happy", "Shall I play for you as well? One of us should win on your side."),
  ],
  /** The student has just scored, and Perry is still ahead. */
  shrug: [
    line("cool", "I let you have that one."),
    line("happy", "Aww, you got one. Shall we frame it?"),
    line("cool", "Beginner's luck. It wears off."),
    line("silly", "I was looking at a bird."),
  ],
  /** It is level again. */
  level: [
    line("grumpy", "Level. That's a rounding error."),
    line("calm", "Hm. All right, you have my attention."),
    line("cool", "This is where it gets interesting. For me."),
  ],
  /** The student is ahead. */
  behind: [
    line("calm", "Okay, you're not that bad."),
    line("grumpy", "I'm going to start trying now."),
    line("cool", "That was the warm-up. This is the real one."),
    line("grumpy", "The ball is definitely heavier on my side."),
    line("calm", "Fine. Gloves off. I don't have gloves."),
    line("grumpy", "Nobody told me we were counting."),
  ],
  /** The student is far ahead. */
  farBehind: [
    line("cross", "Who moved my paddle?!"),
    line("cross", "I demand to see the replay!"),
    line("grumpy", "My pixels are cold. It's a medical thing."),
    line("cross", "That was OUT! It was so out!"),
    line("sad", "I'm fine. This is my fine face."),
    line("cross", "Okay, NOW I'm trying! That was somebody else!"),
  ],
  /** Perry has just scored, and is still behind. */
  comeback: [
    line("excited", "There it is! Did you see that?!"),
    line("cool", "And so it begins."),
    line("happy", "Hear that? That's a comeback."),
  ],
  /** One point from winning, for each of them. */
  perryNearlyWins: [
    line("excited", "One more! Tell your friends to look away!"),
    line("cool", "Match point. Any last words?"),
  ],
  studentNearlyWins: [
    line("grumpy", "Nobody panic. I'm not panicking. You're panicking."),
    line("sad", "We could stop here and call it a draw?"),
    line("cross", "You haven't won yet! Stop smiling!"),
  ],
  perryWins: [
    line("glad", "And the crowd goes wild! The crowd is me."),
    line("cool", "Good game. For me."),
    line("happy", "Don't feel bad. I live in here."),
    line("excited", "Again! Again! I like this game!"),
  ],
  perryThrashesYou: [
    line("silly", "Was that a game or a tour of my trophy room?"),
    line("cool", "I'd shake your hand, but you'd probably miss it."),
    line("happy", "I won't mention this again. Until tomorrow."),
  ],
  /** The student won, but only just. Perry can take it in any of these ways. */
  studentWins: [
    line("grumpy", "I slipped. On a pixel. It happens."),
    line("cool", "I let you win. It's called being a good host."),
    line("happy", "Fine. That was good. I'll deny I said that."),
    line("excited", "Rematch! Right now! Best of a hundred!"),
    line("cross", "The paddle was broken! I want a new paddle!"),
    line("silly", "I was playing the other game, where you lose on purpose. I won."),
  ],
  /** The student won by a lot. */
  studentThrashesPerry: [
    line("sad", "I need a minute. And a biscuit."),
    line("cross", "THIS GAME IS RIGGED! I'd know, I live in it!"),
    line("grumpy", "I'm not sulking. I'm facing this way because I like the wall."),
    line("happy", "Okay. Wow. Teach me that."),
    line("silly", "Good news: I've retired from sport. Just now."),
    line("sad", "Please don't tell Snake about this."),
  ],
  /** Back from flipping round the screen, because the student has won 3, 6, 9 or so more games than Perry. */
  flips: [
    line("silly", "Whoa. Who's spinning? Is it me or the court?"),
    line("cool", "I meant to do that. It's called a warm-down."),
    line("grumpy", "Put the floor back where it was."),
    line("silly", "I can see three of you. I'm losing to all of them."),
  ],
  /** Back from the big one: the student won and Perry didn't score at all. */
  flawless: [
    line("silly", "Nil? NIL?! I've been round the screen twice and it's still nil!"),
    line("sad", "Not one point. I'm going to live in the dinosaur game."),
    line("happy", "Seven nil. I'm not even cross. I'm too dizzy."),
  ],
} satisfies Record<string, readonly Line[]>;
