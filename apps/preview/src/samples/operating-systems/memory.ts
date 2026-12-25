import type { SampleCategory } from "../../sample.ts";

export const memory: SampleCategory = {
  name: "Memory",
  source: "paging.md",
  concepts: [
    {
      name: "Paging", summary: "How virtual addresses are turned into physical ones, a page at a time.",
      cards: [
        ["What does an entry in a page table say?", "Which frame of physical memory holds the page, with flags such as valid and writable."],
        ["How many bits of offset does a 4 KiB page need?", "12, because 2¹² = 4096."],
        ["What is a TLB?", "A small, fast cache of recent translations from pages to frames."],
        ["What is a page fault?", "The processor can't translate an address, so it stops the program and hands over to the operating system."],
      ],
      notes: [
        { kind: "paragraph", text: "Every process has its own virtual addresses, and they all seem to begin at zero. Memory is cut into pieces of equal size: pages in the virtual address space and frames in physical memory. A page table says which frame holds each page. Pages that sit side by side don't have to be in neighbouring frames." },
        { kind: "paragraph", text: "To translate an address, split it. The upper bits are the page number and the lower bits are the offset inside the page. Look up the frame, put it in place of the page number, and leave the offset as it is." },
        { kind: "code", text: "4 KiB pages, so the offset is 12 bits (3 hex digits)\n\nvirtual address   0x1 3F8      page 0x1, offset 0x3F8\npage table        page 0x1 is in frame 0x6\nphysical address  0x6 3F8" },
        { kind: "paragraph", text: "The page table is in memory too, so every access would need at least one more. The TLB avoids that: it remembers recent translations, and because programs stay in the same pages for a while, it nearly always has the one that is needed." },
        { kind: "bullets", items: ["If the page is on disk, the operating system loads it, updates the table and runs the instruction again.", "If the process isn't allowed to use the address, it is stopped. This is what a segmentation fault is."] },
        { kind: "example", text: "With mmap, a program can open a 1 GiB file and use it at once, although none of it is in memory yet. Page faults load the parts that the program touches, when it touches them." },
        { kind: "added", text: "One flat table for a 64-bit address space would be enormous, so real page tables are trees. x86-64 processors use four levels, and newer ones can use five.", sourceTitle: "Linux kernel documentation: 5-level paging", sourceUrl: "https://docs.kernel.org/arch/x86/x86_64/5level-paging.html" },
      ],
      ideas: [
        { idea: "translating an address", questions: [
          {
            ask: "Pages are 4 KiB, and virtual page 2 is in frame 7. What is the physical address for virtual address 0x2A4C?",
            right: "0x7A4C", wrong: ["0x2A4C", "0x9A4C", "0x72A4C"],
            why: "4 KiB pages have a 12-bit offset, the last three hex digits. The page number 2 is replaced by the frame number 7, and the offset A4C stays.",
          },
          {
            ask: "A machine has 1 KiB (1024-byte) pages and the page table below. Translate virtual address 3000 into a physical address. Show the page number and the offset.\n```\npage   frame   valid\n0      3       1\n1      8       1\n2      5       1\n3      -       0\n```",
            points: [["The page number is 3000 ÷ 1024 = 2, rounded down", 1, /page\W+(number\W+)?(is\W+)?(=\W*)?2\b|2\s*(remainder|rem|r)\b|2\s*(×|\*|x)\s*1024/i], ["The offset is 3000 − 2048 = 952", 1, /\b952\b/], ["The table puts page 2 in frame 5", 1, /frame\W+(is\W+)?(=\W*)?5\b|5\s*(×|\*|x)\s*1024|5120/i], ["The physical address is 5 × 1024 + 952 = 6072", 1, /\b6,?072\b/]],
            model: "3000 ÷ 1024 = 2, remainder 952, so this is page 2 with offset 952. The table puts page 2 in frame 5. The physical address is 5 × 1024 + 952 = 6072.",
            weak: "3000 / 1024 = 2.93, so it is page 2, and page 2 is in frame 5.",
            good: "Page = 2, offset = 3000 − 2048 = 952. Page 2 is in frame 5, so 5 × 1024 + 952 = 6072.",
          },
        ] },
        { idea: "what happens on a page fault", questions: [
          {
            ask: "A process reads from a page that it may use but that is on disk. What happens first?",
            right: "The processor raises a page fault and the operating system takes over",
            wrong: ["The process is stopped with a segmentation fault", "The TLB fetches the page from disk", "The read returns zero and the program carries on"],
            why: "The hardware only notices that the entry isn't valid. It takes the operating system to find out why, and to load the page.",
          },
          {
            ask: "A process touches a page that it may use, but the page is on disk. Describe what the operating system does until the process can carry on.",
            points: [["It takes over after the page fault and checks that the access is allowed", 1, /page fault|trap|interrupt|exception|(check|allowed|valid)/i], ["It finds a free frame, and removes another page if there is none", 1, /(free|empty|spare)[^.]{0,20}frame|evict|replace|swap[^.]{0,15}out|remov/i], ["It reads the page from disk into the frame", 1, /(read|load|fetch|bring|get|copy|copies|move)[^.]{0,50}(disk|page|memory|frame)/i], ["It updates the page table and runs the same instruction again", 1, /page table|entry|mapping|again|restart|retry|retries|re-?run/i]],
            model: "The page fault hands control to the operating system, which checks that the process may use this address. It finds a free frame, and if there is none it removes another page first, writing it to disk if it was changed. It reads the page from disk into the frame, marks the entry in the page table as valid, and runs the same instruction again.",
            weak: "It gets the page from disk and puts it into memory.",
            good: "There's a page fault so the OS takes over. It finds a free frame or evicts something, loads the page from disk into it, updates the page table and then retries the instruction.",
          },
        ] },
      ],
    },
  ],
  related: [],
};
