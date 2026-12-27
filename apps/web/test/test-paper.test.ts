import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SnowError } from "@snow/shared";
import { LONGEST_MS, PAUSE_MS, RETRY_MS, Saver, type SaveState } from "../src/features/test/saver.ts";
import { blanks, timeLeft, toComeBackTo, warning } from "../src/features/test/words.ts";

describe("saving answers", () => {
  let sent: string[], states: SaveState[], saved: string[], refused: number, send: (id: string, answer: string) => Promise<void>, saver: Saver;
  beforeEach(() => {
    vi.useFakeTimers();
    sent = []; states = []; saved = []; refused = 0;
    send = async () => {};
    saver = new Saver((id, answer) => { sent.push(`${id}=${answer}`); return send(id, answer); }, { onState: (s) => states.push(s), onSaved: (id) => saved.push(id), onRefused: () => { refused++; } });
  });
  afterEach(() => { vi.useRealTimers(); });

  it("waits for a pause in the typing and sends only the latest text", async () => {
    for (const text of ["a", "ab", "abc"]) { saver.change("q1", text); await vi.advanceTimersByTimeAsync(PAUSE_MS / 2); }
    expect(sent).toEqual([]);
    await vi.advanceTimersByTimeAsync(PAUSE_MS);
    expect(sent).toEqual(["q1=abc"]);
    expect(states.at(-1)).toBe("saved");
  });
  it("saves now and then even if the typing never stops", async () => {
    for (let ms = 0; ms <= LONGEST_MS; ms += 200) { saver.change("q1", String(ms)); await vi.advanceTimersByTimeAsync(200); }
    expect(sent.length).toBeGreaterThan(0);
  });
  it("never has two requests under way, so an older text can't arrive last", async () => {
    let arrive = () => {};
    send = () => new Promise((done) => { arrive = done; });
    saver.change("q1", "old");
    await vi.advanceTimersByTimeAsync(PAUSE_MS);
    saver.change("q1", "new"); saver.change("q2", "other");
    await vi.advanceTimersByTimeAsync(PAUSE_MS * 3);
    expect(sent).toEqual(["q1=old"]);
    expect(saved).toEqual([]);
    for (let i = 0; i < 3; i++) { arrive(); await vi.advanceTimersByTimeAsync(0); }
    expect(sent).toEqual(["q1=old", "q1=new", "q2=other"]);
    expect(saved).toEqual(["q1", "q2"]);
  });
  it("keeps what couldn't be sent and tries again by itself", async () => {
    send = async () => { throw new SnowError("Snow Study can't be reached.", "unavailable"); };
    saver.change("q1", "kept");
    await vi.advanceTimersByTimeAsync(PAUSE_MS);
    expect(states.at(-1)).toBe("retrying");
    await expect(saver.flush()).rejects.toThrow("can't be reached");
    send = async () => {};
    await vi.advanceTimersByTimeAsync(RETRY_MS);
    expect(sent.at(-1)).toBe("q1=kept");
    expect(states.at(-1)).toBe("saved");
    await vi.advanceTimersByTimeAsync(RETRY_MS * 5);
    expect(sent).toHaveLength(3);
  });
  it("sends what is waiting at once when asked, and joins a request that is under way", async () => {
    saver.change("q1", "a"); saver.change("q2", "b");
    await Promise.all([saver.flush(), saver.flush()]);
    expect(sent).toEqual(["q1=a", "q2=b"]);
  });
  it("gives up when the paper takes no more answers", async () => {
    send = async () => { throw new SnowError("Time is up.", "conflict"); };
    saver.change("q1", "late"); saver.change("q2", "later");
    await vi.advanceTimersByTimeAsync(PAUSE_MS + RETRY_MS * 3);
    expect(sent).toEqual(["q1=late"]);
    expect(refused).toBe(1);
  });
});

it("counts minutes until the last five, then seconds", () => {
  const minutes = 60_000;
  expect([90 * minutes, 90 * minutes - 1, 5 * minutes + 1].map(timeLeft)).toEqual(["90 minutes left", "90 minutes left", "6 minutes left"]);
  expect([5 * minutes, 5 * minutes - 1000, 61_000, 9_001, 1, 0, -4000].map(timeLeft)).toEqual(["5:00 left", "4:59 left", "1:01 left", "0:10 left", "0:01 left", "0:00 left", "0:00 left"]);
  expect([5 * minutes, 2.4 * minutes, minutes, 20_000].map((ms) => warning(ms).split(" left")[0])).toEqual(["5 minutes", "2 minutes", "One minute", "Less than a minute"]);
});
it("names the questions that are blank or flagged", () => {
  expect([blanks([], 5), blanks([], 1)]).toEqual(["All 5 questions have an answer.", "The question has an answer."]);
  expect([blanks([4], 5), blanks([1, 4], 5), blanks([1, 3, 4], 5), blanks([1, 2], 2), blanks([1], 1)]).toEqual(["Question 4 is still blank.", "Questions 1 and 4 are still blank.", "Questions 1, 3 and 4 are still blank.", "All 2 questions are still blank.", "The question is still blank."]);
  expect(blanks([1, 2, 5, 7, 8, 9, 10], 12)).toBe("Questions 1, 2, 5 and 7 to 10 are still blank.");
  expect(blanks([3, 4, 5], 12)).toBe("Questions 3 to 5 are still blank.");
  expect(toComeBackTo([2, 9])).toBe("You flagged questions 2 and 9 to come back to.");
  expect(toComeBackTo([])).toBeUndefined();
});
