import { drawing, type Choice, type Drawing, type Picture, type Sample, type SampleCategory, type Written } from "../sample.ts";
import { computerNetworks } from "../samples/computer-networks/index.ts";
import { operatingSystems } from "../samples/operating-systems/index.ts";

/** Names that bench/ai.ts looks for. */
export const STOPS_LATE = "Stopped part way", STOPS_SOON = "Stopped at the start", CHATTY = "Odds and ends";

const choice = (ask: string, figure?: Picture): Choice => ({ ask, ...(figure ? { figure } : {}), right: "The right answer", wrong: ["A wrong answer", "Another wrong answer", "One more wrong answer"], why: "Because this is the right answer. The others are only here to be wrong." });
/** Each point is worth two marks, so that one of two can be given: "alpha" alone earns half of the first point. */
const written = (ask: string, marks: number, figure?: Picture): Written => {
  const names = ["alpha beta gamma", "delta epsilon zeta", "kappa lambda sigma", "omega theta upsilon", "orange purple violet"].slice(0, marks / 2);
  return { ask: `${ask} Name ${names.length * 3} things to get all ${marks} marks.`, ...(figure ? { figure } : {}), model: `${names.join(", ")}.`, points: names.map((name) => [`Says ${name}`, 2]), weak: "alpha", good: names.join(" ") };
};

/** A topic with three small concepts. `steps` is how far its one smart session got. */
export const tiny = (name: string, steps?: number): Sample => ({
  name,
  ...(steps ? { diary: [{ daysAgo: 3, time: "10:00", add: [name] }, { daysAgo: 2, time: "11:00", smart: steps }] } : {}),
  categories: [{
    name, source: `${name}.pdf`, related: [],
    concepts: ["First", "Second", "Third"].map((nth) => ({
      name: `${nth} idea`, summary: `The ${nth.toLowerCase()} idea of ${name}.`,
      cards: [[`What is the ${nth.toLowerCase()} idea?`, "The one with this answer."]],
      notes: [{ kind: "paragraph", text: `This is what there is to say about the ${nth.toLowerCase()} idea of ${name}.` }],
      ideas: [{ idea: `the ${nth.toLowerCase()} idea`, questions: [choice(`Which answer is right about the ${nth.toLowerCase()} idea of ${name}?`), choice(`Asked another way: what is right about the ${nth.toLowerCase()} idea of ${name}?`)] }],
    })),
  }],
});

const LONG_WORD = "Donaudampfschifffahrtselektrizitätenhauptbetriebswerkbauunterbeamtengesellschaft".repeat(2);
const LONG_ADDRESS = `https://example.org/${"a-very-long-path/".repeat(9)}page.html`;
const LONG_PARAGRAPH = Array.from({ length: 12 }, (_, i) => `Sentence ${i + 1} of a paragraph that goes on for much longer than anyone would like to read in one go, because some lecturers write that way.`).join(" ");
const odds: SampleCategory = {
  name: CHATTY, source: "Everything at once.md",
  concepts: [{
    name: "Unusual lengths", summary: "Text that is far longer or shorter than most.",
    cards: [["Is it?", "Yes"], [`${LONG_PARAGRAPH.slice(0, 260)} What is all of this about?`, `${LONG_PARAGRAPH}\n\n\`\`\`\nfor (int i = 0; i < n; i++) total += values[i] * weights[i] / (double) (sum_of_all_weights + 1); /* wide */\n\`\`\``], [LONG_WORD, LONG_WORD]],
    notes: [
      { kind: "paragraph", text: LONG_PARAGRAPH },
      { kind: "code", text: `$ curl --silent --show-error --location --header "Accept: application/json" "${LONG_ADDRESS}" | python3 -m json.tool\nshort line` },
      { kind: "paragraph", text: `An address: ${LONG_ADDRESS} and a word: ${LONG_WORD}.` },
      { kind: "added", text: "An added fact without a source." },
      { kind: "added", text: "An added fact with a source.", sourceTitle: "A page with quite a long title, as pages in documentation often have", sourceUrl: LONG_ADDRESS },
      { kind: "bullets", items: ["Short", LONG_PARAGRAPH.slice(0, 300), "With `code` in it", LONG_WORD] },
      { kind: "example", text: LONG_PARAGRAPH.slice(0, 400) },
      ...Array.from({ length: 6 }, (_, i) => ({ kind: "paragraph" as const, text: `Block ${i + 8} of a long section.` })),
    ],
    ideas: [{ idea: "unusual lengths", questions: [choice("Is this text long or short?"), choice("How long is this text?")] }],
  }],
  related: [{ text: "Related, without a source." }, { text: "Related, with a source.", sourceTitle: "Example", sourceUrl: "https://example.org/" }],
};
const reading: Sample = {
  name: "Hard cases for reading",
  categories: [...computerNetworks.categories, ...operatingSystems.categories, odds],
  diary: [
    { daysAgo: 9, time: "09:00", add: [...computerNetworks.categories, ...operatingSystems.categories, odds].map((c) => c.name) },
    { daysAgo: 2, time: "14:00", ask: Array.from({ length: 32 }, (_, i) => i % 5 ? `Question ${i + 1}: how do TCP and UDP compare?` : `Question ${i + 1}, which is a long one. ${LONG_PARAGRAPH.slice(0, 280)}`) },
  ],
};

const boxes = (columns: number, rows: number): Drawing => {
  const width = columns * 150 + 20, height = rows * 100 + 20;
  return drawing(width, height, `A grid of ${columns} by ${rows} numbered boxes.`, Array.from({ length: columns * rows }, (_, i) => {
    const x = 20 + (i % columns) * 150, y = 20 + Math.floor(i / columns) * 100;
    return `<rect x="${x}" y="${y}" width="130" height="80" fill="none" stroke="${i % 4 ? "#000" : "#ff4fa0"}" stroke-width="2"/><text x="${x + 65}" y="${y + 46}">Box ${i + 1}</text>`;
  }).join(""));
};
const photo: Picture = { photo: "a wide photo", alt: "Coloured stripes that stand for a photo." };
const WIDE_CODE = "```c\nint compare(const void *left, const void *right) { return strcmp(((const struct student *) left)->surname, ((const struct student *) right)->surname); }\n```";
const questions: Sample = {
  name: "Hard cases for questions",
  categories: [{
    name: "Figures", source: "Figures.pdf", related: [],
    concepts: [
      { name: "Drawings", summary: "Drawings of every shape.", cards: [["Which shapes are there?", "Narrow, wide and tall."]], notes: [], ideas: [
        { idea: "a narrow drawing", questions: [choice("How many boxes are in this narrow drawing?", boxes(2, 2)), written("Describe this narrow drawing.", 2, boxes(2, 1))] },
        { idea: "a wide drawing", questions: [choice("How many boxes are in this wide drawing?", boxes(7, 2)), written("Describe this wide drawing.", 4, boxes(6, 3))] },
        { idea: "a tall drawing", questions: [choice("How many boxes are in this tall drawing?", boxes(2, 9)), written("Describe this tall drawing.", 6, boxes(3, 8))] },
      ] },
      { name: "Photos", summary: "Photos with a credit.", cards: [["What does a photo need?", "A credit."]], notes: [], ideas: [{ idea: "a photo", questions: [choice("What does this photo show?", photo), written("Describe this photo.", 4, photo)] }] },
    ],
  }, {
    name: "Text", source: "Text.pdf", related: [],
    concepts: [
      { name: "Code and long options", summary: "Text that is wide or long.", cards: [["What is `qsort`?", "A function that sorts."]], notes: [], ideas: [
        { idea: "code in the question", questions: [choice(`What does this function compare?\n\n${WIDE_CODE}`), written(`Explain what this function does.\n\n${WIDE_CODE}`, 6)] },
        { idea: "code in the options", questions: [
          { ask: "Which of these swaps `a` and `b`?", right: "```c\nint t = a;\na = b;\nb = t;\n```", wrong: ["```c\na = b;\nb = a;\n```", "`a = b, b = a;`", WIDE_CODE], why: "It keeps `a` in `t` before it is overwritten." },
          { ask: "Which option is the long one?", right: LONG_PARAGRAPH.slice(0, 280), wrong: ["Short", "`x`", LONG_WORD], why: LONG_PARAGRAPH },
        ] },
      ] },
      { name: "Many marks", summary: "Written questions with up to ten marks.", cards: [["How many marks can a question have?", "Up to ten."]], notes: [], ideas: [{ idea: "ten marks", questions: [written("Write a long answer.", 10), written("Write another long answer.", 8)] }] },
      { name: "Too few questions", summary: "An idea with a single question.", cards: [["How many questions should an idea have?", "At least two."]], notes: [], ideas: [{ idea: "an idea with one question", questions: [choice("Is this the only question on its idea?")] }], spare: [{ idea: "an idea with one question", questions: [choice("Is this the second question on its idea?")] }] },
    ],
  }],
  diary: [
    { daysAgo: 12, time: "09:00", add: ["Figures", "Text"] },
    ...[11, 8, 5, 2].map((daysAgo) => ({ daysAgo, time: "10:00", test: "untimed" as const })),
    { daysAgo: 1, time: "10:00", smart: 9 },
  ],
};

export const hard: Sample[] = [
  reading, questions,
  tiny("Distributed systems: consensus, replication and fault tolerance, from the two generals' problem to Paxos, Raft and Byzantine agreement", 4),
  tiny("CS3012_lecture_slides_and_worksheets_weeks_1_to_12_final_version_2", 9),
  tiny("Введение в операционные системы", 6), tiny("离散数学", 9), tiny("مقدمة في شبكات الحاسوب", 4), tiny("מבוא למדעי המחשב"),
];
/** These stay the way their names say. */
export const stopping: Sample[] = [tiny(STOPS_LATE), tiny(STOPS_SOON)];

const MODULES = "Algorithms, Linear algebra, Compilers, Machine learning, Human anatomy, Contract law, Organic chemistry, Statistics, Microeconomics, Thermodynamics, Medieval history, Software engineering, Computer architecture, Calculus, Genetics, Cryptography, Film studies, Number theory, Ecology, Psychology, Astronomy, French, Marketing, Philosophy of mind, Geology, Fluid mechanics, Game theory, Phonetics, Web development, Immunology, Robotics, Art history, Nutrition, Sociology, Embedded systems";
export const many: Sample[] = MODULES.split(", ").map((name, i) => tiny(name, i % 10));
