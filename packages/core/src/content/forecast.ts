/** Seconds of expected work that count as evidence before anything has been measured, so one quick part doesn't promise too much. */
const CAUTION = 60;

/** Says when a pool of jobs will be done. It starts from how long each usually takes, and learns from how long they really take. */
export class Forecast {
  private readonly began = new Map<number, number>();
  private measured = { real: CAUTION, usual: CAUTION };
  private next = 0;
  /** `usual` holds the seconds each job usually takes, in the order they start. `now` is in ms, like everything else here. */
  constructor(private readonly usual: readonly number[], private readonly atOnce: number, private readonly now: () => number) {}

  start(): number {
    this.began.set(this.next, this.now());
    return this.next++;
  }
  finish(job: number): void {
    this.measured.real += (this.now() - this.began.get(job)!) / 1000;
    this.measured.usual += this.usual[job]!;
    this.began.delete(job);
  }

  /** Runs the rest through the same pool on paper: each waiting job goes to whoever is free first. */
  readyAt(): number {
    const now = this.now(), length = (job: number) => this.usual[job]! * 1000 * this.measured.real / this.measured.usual;
    const free = Array.from({ length: this.atOnce }, () => now);
    [...this.began].forEach(([job, began], worker) => { free[worker] = Math.max(now, began + length(job)); });
    for (let job = this.next; job < this.usual.length; job++) free[free.indexOf(Math.min(...free))]! += length(job);
    return Math.max(...free);
  }
}
