import type { SampleCategory } from "../../sample.ts";

export const processes: SampleCategory = {
  name: "Processes",
  source: "processes-and-scheduling.md",
  concepts: [
    {
      name: "Creating processes", summary: "How fork makes a copy of a process, and how exec and wait turn that into running programs.",
      cards: [
        ["What does fork() return?", "0 in the child, the child's process id in the parent, and −1 if it failed."],
        ["A child changes a global variable after fork(). Does the parent see the change?", "No. Each process has its own memory, and the child's began as a copy."],
        ["How does a shell run a command?", "```c\npid_t pid = fork();\nif (pid == 0) {\n    execvp(argv[0], argv);\n    _exit(127);        /* only if exec failed */\n}\nwaitpid(pid, &status, 0);\n```"],
      ],
      notes: [
        { kind: "paragraph", text: "A process is a running program: its memory, its open files, and the place it has reached. On Unix, a process makes a new one by calling fork(). The new process, the child, is a copy of its parent. Both carry on from the line after the call." },
        { kind: "paragraph", text: "How do they know which is which? fork() is called once but returns twice: 0 in the child, and the child's process id in the parent. So an if on the result sends each of them its own way." },
        { kind: "code", text: "int x = 1;\npid_t pid = fork();\n\nif (pid == 0) {          /* only the child gets here */\n    x = 100;\n    printf(\"child: %d\\n\", x);      /* child: 100 */\n} else {                 /* only the parent gets here */\n    wait(NULL);\n    printf(\"parent: %d\\n\", x);     /* parent: 1 */\n}" },
        { kind: "paragraph", text: "The parent still sees 1, because the two processes don't share memory. wait() makes the parent pause until a child has ended, so here the child always prints first. Without it, either could be first." },
        { kind: "example", text: "Two calls to fork() in a row make four processes, not three. After the first there are two, and both of them make the second call." },
        { kind: "paragraph", text: "To run a different program, the child calls exec. It replaces the program in the process with a new one and doesn't come back, unless it fails. fork, exec and wait are all that a shell needs to run a command." },
        { kind: "added", text: "Copying all of the memory at once would be slow, so Linux doesn't. Parent and child share the same pages until one of them writes to a page, and only that page is copied. This is called copy-on-write.", sourceTitle: "Linux manual: fork(2)", sourceUrl: "https://man7.org/linux/man-pages/man2/fork.2.html" },
      ],
      ideas: [
        { idea: "following a program through fork", questions: [
          {
            ask: "Every call to `fork()` here succeeds. How many processes are there in the end, counting the first one?\n```c\nint main(void) {\n    fork();\n    fork();\n    fork();\n    return 0;\n}\n```",
            right: "8", wrong: ["3", "4", "6"],
            why: "Each call doubles the number of processes, because every process that exists by then makes it: 1, 2, 4, 8.",
          },
          {
            ask: "What does this program print, and in which order? Explain why the two numbers are different, and what `wait(NULL)` does. Assume that `fork()` succeeds.\n```c\nint x = 5;\n\nint main(void) {\n    if (fork() == 0) {\n        x += 10;\n        printf(\"child %d\\n\", x);\n        return 0;\n    }\n    wait(NULL);\n    printf(\"parent %d\\n\", x);\n    return 0;\n}\n```",
            points: [["It prints “child 15”", 1, /child\W+15|15[^.]{0,20}child/i], ["It then prints “parent 5”", 1, /parent\W+(\w+\W+){0,2}5\b/i], ["The child changes its own copy of x, so the parent's x stays the same", 1, /(own|separate|different|copy|doesn't share|don't share|not share)/i], ["wait makes the parent pause until the child has ended, so the order is fixed", 1, /(wait|pause|stop|block)[^.]{0,60}(until|for|child|finish|end|done)/i]],
            model: "It prints “child 15” and then “parent 5”. The child has its own copy of memory, so adding 10 changes only the child's x. wait(NULL) makes the parent pause until the child has ended, so the child's line always comes first.",
            weak: "child 15 and then parent 15, because x is a global variable.",
            good: "child 15, then parent 5. fork copies the memory so the child only changes its own x. wait makes the parent block until the child is finished, so it's always in this order.",
          },
        ] },
        { idea: "what fork returns", questions: [
          {
            ask: "What does `fork()` return in the child?",
            right: "0", wrong: ["The parent's process id", "Its own process id", "−1"],
            why: "The child gets 0, and the parent gets the child's process id. −1 means that no child was made. The child can call getpid() to learn its own id.",
          },
          {
            ask: "After `fork()`, parent and child both carry on from the same line of the same program. Explain how they can still do different things.",
            points: [["fork returns in both processes (it is called once and returns twice)", 1, /twice|(both|each)[^.]{0,40}(return|get|value)|returns?[^.]{0,40}(both|each|different)/i], ["The result is 0 in the child and the child's process id in the parent", 1, /\b0\b[^.]{0,20}(in|for|to)? ?(the )?child|child[^.]{0,20}\b(0|zero)\b/i], ["An if on the result sends each process into its own branch", 1, /\bif\b|branch|check|test|condition/i]],
            model: "fork is called once but returns twice, once in each process. It returns 0 in the child and the child's process id in the parent. The program tests this value with an if, so each process takes its own branch.",
            weak: "One of them is the child and the other is the parent, so they can check which one they are.",
            good: "fork returns a different value in each: 0 in the child and the child's pid in the parent. You put that in an if so they go down different branches.",
          },
        ] },
      ],
      spare: [
        { idea: "fork inside a loop", questions: [
          {
            ask: "Every call to `fork()` here succeeds. How many processes are there in all, counting the first one?\n```c\nfor (int i = 0; i < 3; i++) {\n    if (fork() == 0)\n        break;\n}\n```",
            right: "4", wrong: ["3", "7", "8"],
            why: "Each child leaves the loop at once, so only the first process calls fork again. It makes three children: 1 + 3 = 4. Without the break there would be 8.",
          },
          {
            ask: "This loop is meant to start 3 workers, but it starts 7. Explain why, and say how to fix it.\n```c\nfor (int i = 0; i < 3; i++) {\n    if (fork() == 0)\n        work();\n}\n```",
            points: [["After work() the child carries on with the loop and calls fork itself", 2, /child[^.]{0,80}(loop|carr|continu|keep|goes on|fork)/i], ["End the child after its work, with exit (or break or return)", 1, /\b(_?exit|break|return)\b/i]],
            model: "When work() returns, the child is still inside the loop. It goes on to the next round and calls fork itself, so the children make children of their own: 7 in all. Put exit(0) after work(), so that each child ends when its work is done.",
            weak: "The children keep going round the loop, so they fork as well.",
            good: "The child doesn't stop after work(), it carries on round the loop and forks as well. Add exit(0) after work().",
          },
        ] },
      ],
    },
    {
      name: "Scheduling", summary: "How the operating system chooses which process runs next, and how to compare the choices.",
      cards: [
        ["What is turnaround time?", "The time from a job's arrival until it is finished."],
        ["What is response time?", "The time from a job's arrival until it first gets to run."],
        ["What is the cost of a very short time slice?", "More of the time goes on context switches and less on work."],
      ],
      notes: [
        { kind: "paragraph", text: "There are usually more processes ready to run than processors to run them. The scheduler picks one, and later switches to another. Saving one process and loading the next is called a context switch, and it takes a little time." },
        { kind: "bullets", items: ["First come, first served: simple, but one long job holds up all the short ones behind it. This is called the convoy effect.", "Shortest job first: gives the lowest average turnaround time when all jobs are there from the start. But you rarely know how long a job will take.", "Round robin: every job runs for one time slice and then goes to the back of the queue. Each gets a turn soon, but most finish later."] },
        { kind: "code", text: "All arrive at time 0:  A needs 10 ms, B 2 ms, C 3 ms\n\nFirst come, first served    A ends at 10, B at 12, C at 15    average 37/3 ≈ 12.3\nShortest job first          B ends at 2, C at 5, A at 15      average 22/3 ≈ 7.3" },
        { kind: "example", text: "Moving the long job to the end costs A only 5 ms, but it saves B and C 10 ms each. This is why shortest job first wins on average." },
        { kind: "paragraph", text: "In round robin, the length of the slice matters. With a slice of 10 ms and a switch of 1 ms, 1 ms in every 11 is lost, about 9%. A shorter slice feels quicker but wastes more. A very long one turns round robin into first come, first served." },
        { kind: "added", text: "For ordinary programs, Linux uses none of these as they stand. Its scheduler, EEVDF, keeps track of how much time each task is owed. Among those that haven't had more than their share, it runs the one with the earliest virtual deadline.", sourceTitle: "Linux kernel documentation: EEVDF scheduler", sourceUrl: "https://docs.kernel.org/scheduler/sched-eevdf.html" },
      ],
      ideas: [
        { idea: "working out turnaround times", questions: [
          {
            ask: "Jobs A, B and C arrive at time 0, in that order. They need 9, 3 and 3 ms. What is the average turnaround time with shortest job first?",
            right: "8 ms", wrong: ["12 ms", "5 ms", "3 ms"],
            why: "B ends at 3, C at 6 and A at 15, so the average is 24/3 = 8. First come, first served gives 12. 5 is the average length of a job, and 3 is the average time spent waiting.",
          },
          {
            ask: "Jobs A, B and C arrive at time 0, in that order. They need 6, 3 and 3 ms. Work out the average turnaround time for first come, first served and for shortest job first. Then explain the difference.",
            points: [["First come, first served: the jobs end at 6, 9 and 12 ms", 1, /6\D{1,12}9\D{1,12}12/], ["The average is 9 ms", 1, /27\s*\/\s*3|(average|avg|mean|=)[^.\n]{0,25}\b9\b|\b9 ?ms/i], ["Shortest job first: the jobs end at 3, 6 and 12 ms", 1, /3\D{1,12}6\D{1,12}12/], ["The average is 7 ms", 1, /21\s*\/\s*3|(average|avg|mean|=)[^.\n]{0,25}\b7\b|\b7 ?ms/i], ["The short jobs no longer wait behind the long one", 1, /(short|b and c)[^.]{0,60}(wait|behind|stuck|first|held)|convoy/i]],
            model: "First come, first served: the jobs end at 6, 9 and 12 ms, so the average is 27/3 = 9 ms. Shortest job first: B ends at 3, C at 6 and A at 12, so the average is 21/3 = 7 ms. The short jobs no longer wait behind the long one, which saves them more than it costs A.",
            weak: "FCFS: 6, 9, 12, so the average is 9 ms. Shortest job first is quicker.",
            good: "FCFS ends at 6, 9, 12, average 27/3 = 9. SJF ends at 3, 6, 12, average 21/3 = 7. It's better because the short ones don't get stuck behind A.",
          },
        ] },
        { idea: "choosing a time slice", questions: [
          {
            ask: "Round robin runs with a time slice of 4 ms, and a context switch takes 1 ms. All jobs always use their full slice. What share of the time is lost to switching?",
            right: "20%", wrong: ["25%", "4%", "80%"],
            why: "Every 4 ms of work is followed by 1 ms of switching, so 1 ms in every 5 is lost.",
          },
          {
            ask: "A round-robin scheduler's time slice can be made very short or very long. For each of the two, give one advantage and one disadvantage.",
            points: [["Very short: every job gets its first turn soon, so the response time is good", 1, /short[^.]{0,90}(respon|turn|soon|quick|interactive)/i], ["Very short: more of the time goes on context switches", 1, /(context )?switch[^.]{0,60}|overhead/i], ["Very long: little time is lost to switching", 1, /long[^.]{0,80}(less|few|little|low|efficient)|(less|few|little)[^.]{0,30}(switch|overhead)/i], ["Very long: it behaves like first come, first served, and jobs wait longer for their first turn", 1, /(first.come|fcfs|fifo)|long[^.]{0,120}(wait|respon|slow)/i]],
            model: "With a very short slice, every job gets a turn soon, so the response time is good, but more of the time goes on context switches. With a very long slice, little is lost to switching, but it behaves like first come, first served, and jobs wait a long time for their first turn.",
            weak: "A short slice means that every job gets a turn quickly. A long slice is slower.",
            good: "Short slice: good response time as everyone gets a turn quickly, but lots of overhead from context switches. Long slice: less overhead, but it basically becomes FCFS so you wait ages for your first turn.",
          },
        ] },
      ],
    },
  ],
  related: [
    { text: "On Windows, a program starts another with a single call, CreateProcess, which makes the new process and names the program to run in it.", sourceTitle: "Microsoft Learn: CreateProcessA function", sourceUrl: "https://learn.microsoft.com/en-us/windows/win32/api/processthreadsapi/nf-processthreadsapi-createprocessa" },
  ],
};
