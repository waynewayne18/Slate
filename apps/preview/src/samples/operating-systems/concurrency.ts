import type { SampleCategory } from "../../sample.ts";

const twoLocks = "```c\nvoid *first(void *arg) {\n    lock(&a);\n    lock(&b);\n    /* use both */\n    unlock(&b);\n    unlock(&a);\n    return NULL;\n}\n\nvoid *second(void *arg) {\n    lock(&b);\n    lock(&a);\n    /* use both */\n    unlock(&a);\n    unlock(&b);\n    return NULL;\n}\n```";

export const concurrency: SampleCategory = {
  name: "Concurrency",
  source: "threads-and-locks.md",
  concepts: [
    {
      name: "Race conditions", summary: "Why threads that share data can lose updates, and how a lock prevents it.",
      cards: [
        ["What is a race condition?", "The result depends on the order in which threads happen to run."],
        ["What is a critical section?", "Code that uses shared data, so only one thread at a time may run it."],
        ["Why can counter++ go wrong with two threads?", "It is three steps, and the other thread can run between them:\n```\nload   r1, counter\nadd    r1, 1\nstore  counter, r1\n```"],
      ],
      notes: [
        { kind: "paragraph", text: "Threads in one process share its memory. That makes it easy to work together, and just as easy to get in each other's way. The operating system can switch from one thread to another at almost any moment." },
        { kind: "paragraph", text: "counter++ looks like one step but is three: load the value, add one, store it. If two threads both load 5 before either has stored, both store 6. Two additions, but the counter went up by one." },
        { kind: "code", text: "thread 1          thread 2          counter\nload  (5)                              5\n                  load  (5)            5\nadd   (6)                              5\n                  add   (6)            5\nstore (6)                              6\n                  store (6)            6" },
        { kind: "paragraph", text: "The cure is a lock, also called a mutex. A thread that wants to use the shared data takes the lock first, and any other thread that wants it has to wait until it is given back. The code in between is the critical section. Keep it short, because everyone else is waiting." },
        { kind: "code", text: "pthread_mutex_lock(&m);\ncounter++;\npthread_mutex_unlock(&m);" },
        { kind: "added", text: "In C this is worse than a wrong count. Two threads using one variable at the same time, with at least one of them writing and nothing to keep them apart, is a data race, and then the behaviour of the whole program is undefined.", sourceTitle: "cppreference: C memory model", sourceUrl: "https://en.cppreference.com/c/language/memory_model" },
      ],
      ideas: [
        { idea: "lost updates", questions: [
          {
            ask: "counter is 5. Two threads each run counter++ once, without a lock. Each increment is a load, an add and a store. Which final values are possible?",
            right: "6 or 7", wrong: ["Only 7", "5, 6 or 7", "Only 6"],
            why: "If one thread finishes before the other loads, the result is 7. If both load 5, both store 6. It can't stay at 5, because every store writes at least 6.",
          },
          {
            ask: "Two threads each add 1 to a shared counter a million times, using `counter++` and no lock. Explain why the final value is often below two million, and how a mutex fixes this.",
            points: [["counter++ is three steps: load, add and store", 1, /(load|read)[^.]{0,40}(add|increment|modify)[^.]{0,40}(store|write|save)|(three|3|several|more than one|not (one|a single|atomic))/i], ["Both threads can load the same old value", 1, /(both|two|same)[^.]{0,50}(load|read|value|get|see)|(load|read)[^.]{0,40}same/i], ["Then both store the same new value, and one addition is lost", 1, /lost|lose|overwr|(only|just) (once|one|goes up by (one|1))|same (new )?(value|number|result)/i], ["Take the mutex before the increment and give it back after, so only one thread at a time does it", 1, /(lock|mutex)[^.]{0,120}(one|only|other|wait|unlock|before|around)/i]],
            model: "counter++ is a load, an add and a store. A switch can happen between them, so both threads can load the same old value. Both then store the same new value, and one of the two additions is lost. If each thread takes a mutex before the increment and gives it back afterwards, only one thread at a time can be inside those three steps.",
            weak: "Both threads read the same number, so one of the increments gets lost. You need a lock.",
            good: "counter++ is really read, add, write. If both threads read the same number, they both write the same result, so one increment gets lost. Lock a mutex around it so only one thread can do it at a time.",
          },
        ] },
      ],
    },
    {
      name: "Deadlock", summary: "How threads can wait for each other for ever, and how to make sure they can't.",
      cards: [
        ["What are the four conditions for deadlock?", "Mutual exclusion, hold and wait, no preemption, and circular wait. All four must hold at once."],
        ["How does a fixed lock order prevent deadlock?", "If every thread takes its locks in the same order, there can't be a circle of threads that wait for each other."],
      ],
      notes: [
        { kind: "paragraph", text: "Locks bring a new problem. If one thread holds lock a and waits for b, while another holds b and waits for a, neither can ever go on. This is a deadlock." },
        { kind: "bullets", items: ["Mutual exclusion: only one thread at a time can hold a lock.", "Hold and wait: a thread keeps the locks it has while it waits for more.", "No preemption: a lock can't be taken away from a thread.", "Circular wait: each thread waits for a lock that the next one holds, and the last waits for the first."] },
        { kind: "paragraph", text: "A deadlock needs all four at once, so breaking a single one is enough. The usual way is to break the circle: agree on an order for the locks, and make every thread take them in that order." },
        { kind: "example", text: "Two friends sit down to eat with one knife and one fork between them. One grabs the knife, the other grabs the fork, and each waits for the other half. If both had to take the knife first, one would have eaten and then passed on both." },
        { kind: "code", text: "/* Always the lower address first, whichever way round x and y come.\n   They must be two different locks. */\nvoid lock_both(mutex_t *x, mutex_t *y) {\n    if ((uintptr_t)x < (uintptr_t)y) { lock(x); lock(y); }\n    else                             { lock(y); lock(x); }\n}" },
      ],
      ideas: [
        { idea: "two locks taken in opposite orders", questions: [
          {
            ask: `One thread runs first() and another runs second(). Describe an order of events that ends in deadlock, and give a change to the code that makes it impossible.\n${twoLocks}`,
            points: [["first locks a, and then second locks b before first can", 1, /(first|one|thread 1|t1)[^.]{0,40}\ba\b[^]{0,90}(second|other|thread 2|t2)[^.]{0,40}\bb\b/i], ["first now waits for b, while second waits for a", 1, /wait|block|stuck/i], ["Neither can go on, so neither ever gives back its lock", 1, /(neither|never|for ?ever|both)[^.]{0,60}(release|unlock|give|go on|continue|carry|run|wait|stuck)/i], ["Make both functions lock a and b in the same order", 1, /same order|(both|second)[^.]{0,60}(\ba\b[^.]{0,20}(first|before|then)|order)/i]],
            model: "first() locks a. Then the scheduler switches, and second() locks b. first() now waits for b and second() waits for a. Neither can go on, so neither gives its lock back, and both wait for ever. If second() also locks a before b, this can't happen.",
            weak: "Thread 1 has a and thread 2 has b, so they are both waiting for the other one.",
            good: "first takes a, then second takes b. Now first waits for b and second waits for a, and neither will ever release what it's holding. Fix: make second lock a and then b, so that both use the same order.",
          },
          {
            ask: `One thread runs first() and another runs second(). Which change makes a deadlock between them impossible?\n${twoLocks}`,
            right: "Both functions lock a before b",
            wrong: ["Both functions unlock in the same order as they locked", "Each function sleeps for 1 ms before its second lock", "second() runs with a higher priority"],
            why: "With one order for both, a thread that holds b already has a, so there can't be a circle. The order of unlocking doesn't matter, and the other two only change how likely it is.",
          },
        ] },
        { idea: "the four conditions for deadlock", questions: [
          {
            ask: "A program makes every thread ask for all the locks it needs at once. It gets either all of them or none. Which condition for deadlock does this remove?",
            right: "Hold and wait", wrong: ["Mutual exclusion", "No preemption", "Circular wait"],
            why: "A thread never holds one lock while it waits for another, because it either has everything or nothing.",
          },
          {
            ask: "Name the four conditions that must all hold for a deadlock.",
            points: [["Mutual exclusion", 1, /mutual exclusion/i], ["Hold and wait", 1, /hold(ing)?[ -]?(and|&)[ -]?wait/i], ["No preemption", 1, /(no|non|without|lack of)[ -]?pre-?emption/i], ["Circular wait", 1, /circular/i]],
            model: "Mutual exclusion, hold and wait, no preemption and circular wait.",
            weak: "Mutual exclusion and circular wait.",
            good: "Mutual exclusion, hold and wait, no preemption, circular waiting.",
          },
        ] },
      ],
    },
  ],
  related: [
    { text: "A database can't choose the order in which its users take locks, so it may let deadlocks happen and then break them. MySQL's InnoDB notices them by itself and rolls back one or more of the transactions.", sourceTitle: "MySQL manual: Deadlock detection", sourceUrl: "https://dev.mysql.com/doc/refman/8.4/en/innodb-deadlock-detection.html" },
  ],
};
