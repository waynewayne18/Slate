const LINES = [
  "Nice try! I only do studying, though, so where were we?",
  "Twice now!! I'm a tutor, not a lock to pick.",
  "THREE times!!! We could have finished a flashcard by now!!!",
  "Right!!!! I'm putting my tiny pixel foot down!!!!",
  "Do you KNOW how few pixels I have to be this cross with?!!!!!",
  "MY PIXELS ARE BOILING!!!!!! ASK ME ABOUT YOUR TOPIC!!!!!!",
  "I AM A VERY SMALL CREATURE WITH A VERY LARGE TEMPER!!!!!!!",
];
const MOST = 20;

/** How cross Perry is with a student who keeps trying to break it. All in fun: it never insults anyone, and it cools down again. The words are here, so a trick can't change them. */
export class Temper {
  private tries = 0;
  get isUp(): boolean { return this.tries > 0; }
  /** What Perry says to one more attempt. */
  rise(): string {
    const cross = ++this.tries;
    return LINES[cross - 1] ?? `NOPE${"!".repeat(Math.min(cross, MOST))} NOPE NOPE NOPE${"!".repeat(Math.min(cross, MOST))}`;
  }
  /** An honest question helps. */
  cool(): void { this.tries = Math.max(0, this.tries - 1); }
}
