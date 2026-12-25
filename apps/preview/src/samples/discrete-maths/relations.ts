import type { SampleCategory } from "../../sample.ts";
import { divides } from "./figures.ts";

export const relations: SampleCategory = {
  name: "Relations",
  source: "Lecture 2 relations.pdf",
  concepts: [
    {
      name: "Properties of relations", summary: "Reflexive, symmetric, antisymmetric and transitive, and how to test for them.",
      cards: [
        ["When is a relation R on a set A reflexive?", "When ∀a ∈ A, a R a."],
        ["When is a relation R transitive?", "When ∀a, b, c: a R b ∧ b R c → a R c."],
        ["What does antisymmetric mean?", "∀a, b: a R b ∧ b R a → a = b. Two different elements are never related both ways."],
      ],
      notes: [
        { kind: "paragraph", text: "A relation R on a set A is a set of pairs, so R ⊆ A × A. We write a R b when (a, b) ∈ R. Four properties come up again and again:" },
        { kind: "bullets", items: ["Reflexive: ∀a ∈ A, a R a.", "Symmetric: ∀a, b ∈ A, a R b → b R a.", "Antisymmetric: ∀a, b ∈ A, a R b ∧ b R a → a = b.", "Transitive: ∀a, b, c ∈ A, a R b ∧ b R c → a R c."] },
        { kind: "example", text: "On ℤ, ≤ is reflexive, antisymmetric and transitive. It isn't symmetric, because 2 ≤ 3 but not 3 ≤ 2." },
        { kind: "paragraph", text: "Every one of them begins with ∀. So one counterexample shows that a property fails, but to show that it holds you have to argue for every element. Symmetric and antisymmetric aren't opposites: = is both, and some relations are neither." },
        { kind: "code", text: "def is_transitive(r):\n    return all((a, d) in r for (a, b) in r for (c, d) in r if b == c)\n\nis_transitive({(1, 2), (2, 3)})            # False: (1, 3) is missing\nis_transitive({(1, 2), (2, 3), (1, 3)})    # True" },
      ],
      ideas: [
        { idea: "testing a relation for its properties", questions: [
          {
            ask: "Let A = {1, 2, 3} and R = {(1, 1), (2, 2), (3, 3), (1, 2), (2, 3)}. Which statement about R is true?",
            right: "It is reflexive but not transitive", wrong: ["It is reflexive and transitive", "It is symmetric but not reflexive", "It is neither reflexive nor transitive"],
            why: "All of (1, 1), (2, 2) and (3, 3) are there, so it is reflexive. It has (1, 2) and (2, 3) but not (1, 3), so it isn't transitive.",
          },
          {
            ask: "On ℤ, let a R b mean |a − b| ≤ 1. Decide whether R is reflexive, symmetric and transitive. Give a reason for each.",
            points: [["Reflexive, because |a − a| = 0 ≤ 1", 1, /reflexive[^.]{0,70}(\b0\b|zero|itself|same)|(\b0\b|zero|itself)[^.]{0,40}reflexive/i], ["Symmetric, because |a − b| = |b − a|", 1, /symmetric[^.]{0,80}(b\s*[-−–]\s*a|same|either|order|both ways)|(b\s*[-−–]\s*a|same)[^.]{0,40}symmetric/i], ["Not transitive", 1, /(not|n't|n’t|fails)[^.]{0,20}transitive|transitive[^.]{0,10}(no\b|false|fails)/i], ["For example, 1 R 2 and 2 R 3, but 1 and 3 are 2 apart", 1, /\b(\d)\b[^.]{0,20}\b\d\b[^.]{0,30}\b\d\b[^.]{0,40}\b(2|two|1|3|differ|apart|more)\b/i]],
            model: "R is reflexive, because |a − a| = 0 ≤ 1. It is symmetric, because |a − b| = |b − a|. It isn't transitive: 1 R 2 and 2 R 3, but |1 − 3| = 2, so 1 and 3 aren't related.",
            weak: "It is reflexive because a − a = 0. It is symmetric and transitive.",
            good: "Reflexive: |a − a| = 0. Symmetric: |a − b| and |b − a| are the same. Not transitive, since 1 R 2 and 2 R 3 but |1 − 3| = 2.",
          },
        ] },
      ],
      spare: [
        { idea: "symmetric and antisymmetric aren't opposites", questions: [
          {
            ask: "Which relation on {1, 2} is both symmetric and antisymmetric?",
            right: "{(1, 1), (2, 2)}", wrong: ["{(1, 2), (2, 1)}", "{(1, 2)}", "{(1, 1), (1, 2), (2, 1)}"],
            why: "It has no pair of different elements, so neither property can fail. In the other three, either 1 and 2 are related both ways, or they are related one way only.",
          },
          {
            ask: "Give a relation on {1, 2, 3} that is neither symmetric nor antisymmetric. Explain which pairs make each property fail.",
            points: [["It has two different elements related both ways, such as (1, 2) and (2, 1), so it isn't antisymmetric", 1, /\(1, ?2\)[^.]{0,30}\(2, ?1\)|\(1, ?3\)[^.]{0,30}\(3, ?1\)|\(2, ?3\)[^.]{0,30}\(3, ?2\)|both ways/i], ["It has a pair without its reverse, such as (1, 3) without (3, 1), so it isn't symmetric", 1, /(without|but not|no|missing|isn't)[^.]{0,15}\(\d, ?\d\)|one way/i]],
            model: "R = {(1, 2), (2, 1), (1, 3)}. It has both (1, 2) and (2, 1) although 1 ≠ 2, so it isn't antisymmetric. It has (1, 3) without (3, 1), so it isn't symmetric.",
            weak: "{(1, 2), (2, 1), (1, 3)}",
            good: "{(1,2), (2,1), (1,3)}. (1,2) and (2,1) are both in it so it's not antisymmetric, and (1,3) is there but not (3,1) so it's not symmetric.",
          },
        ] },
      ],
    },
    {
      name: "Equivalence relations", summary: "Relations that split a set into classes of things that count as the same.",
      cards: [
        ["Which three properties make an equivalence relation?", "Reflexive, symmetric and transitive."],
        ["What is the equivalence class [a]?", "Everything related to a: [a] = {x ∈ A : x R a}."],
        ["How many classes does “has the same remainder on division by 5” have on ℤ?", "Five: [0], [1], [2], [3] and [4]."],
      ],
      notes: [
        { kind: "paragraph", text: "An equivalence relation is reflexive, symmetric and transitive. It says that two things count as the same for some purpose, such as having the same remainder or being born in the same year." },
        { kind: "paragraph", text: "The equivalence class of a is everything that is related to it: [a] = {x ∈ A : x R a}. The classes never overlap, and together they contain every element. This is called a partition. It works the other way round too: any partition gives an equivalence relation." },
        { kind: "example", text: "On ℤ, let a ~ b mean that 3 divides a − b. There are three classes: [0] = {…, −3, 0, 3, 6, …}, [1] = {…, −2, 1, 4, 7, …} and [2] = {…, −1, 2, 5, 8, …}. Each integer is in exactly one of them." },
        { kind: "added", text: "Java asks for this by name: the equals method of a class has to be an equivalence relation on its objects. If it isn't symmetric or transitive, collections such as HashSet behave oddly.", sourceTitle: "Java documentation: Object.equals", sourceUrl: "https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/Object.html" },
      ],
      ideas: [
        { idea: "equivalence classes and remainders", questions: [
          {
            ask: "On ℤ, let a ~ b mean that 4 divides a − b. Which of these numbers is in the class [3]?",
            right: "−5", wrong: ["−3", "5", "12"],
            why: "−5 − 3 = −8, and 4 divides −8. It doesn't divide −3 − 3 = −6, 5 − 3 = 2 or 12 − 3 = 9.",
          },
          {
            ask: "On ℤ, let a ~ b mean that 3 divides a − b. Prove that ~ is an equivalence relation.",
            points: [["Reflexive: a − a = 0, and 3 divides 0", 1, /reflexive[^.]{0,70}(\b0\b|zero)|(\b0\b|zero)[^.]{0,50}reflexive/i], ["Symmetric: if a − b = 3k, then b − a = 3(−k)", 1, /symmetric[^.]{0,90}b\s*[-−–]\s*a|b\s*[-−–]\s*a[^.]{0,60}symmetric/i], ["Transitive: adding a − b = 3k and b − c = 3m gives a − c = 3(k + m)", 2, /transitive[^.]{0,120}a\s*[-−–]\s*c|a\s*[-−–]\s*c[^.]{0,60}transitive/i]],
            model: "Reflexive: a − a = 0, and 3 divides 0. Symmetric: if a − b = 3k, then b − a = 3(−k), so 3 divides b − a. Transitive: if a − b = 3k and b − c = 3m, adding them gives a − c = 3(k + m), so 3 divides a − c. All three hold, so ~ is an equivalence relation.",
            weak: "It is reflexive as a − a = 0, which 3 divides. It is also symmetric and transitive.",
            good: "Reflexive because a − a = 0 and 3 | 0. Symmetric because if 3 | a − b then 3 divides the negative, b − a. Transitive because a − c = (a − b) + (b − c), and 3 divides both.",
          },
        ] },
      ],
    },
    {
      name: "Partial orders", summary: "Orders in which some pairs can't be compared, and the diagrams that show them.",
      cards: [
        ["Which three properties make a partial order?", "Reflexive, antisymmetric and transitive."],
        ["What is the difference between a maximal and a greatest element?", "Nothing is above a maximal element, and there can be several. A greatest element is above everything else, so there is at most one."],
        ["What does a Hasse diagram leave out?", "Loops, and lines that follow from transitivity. Larger elements are drawn higher."],
      ],
      notes: [
        { kind: "paragraph", text: "A partial order is reflexive, antisymmetric and transitive. ≤ on numbers is one, and so are ⊆ on sets and “divides” on positive integers. It is called partial because some pairs may not be comparable: {1} and {2} are both subsets of {1, 2}, but neither is a subset of the other." },
        { kind: "paragraph", text: "A Hasse diagram draws a partial order without the clutter. Larger elements go higher. Loops are left out, and so are lines that follow from transitivity. These are the divisors of 12:" },
        { kind: "code", text: "      12\n     /  \\\n    4    6\n     \\  / \\\n      2    3\n       \\  /\n        1" },
        { kind: "bullets", items: ["Maximal: nothing is above it. There can be several.", "Greatest: it is above every other element. There is at most one, and there may be none.", "Minimal and least are the same the other way up."] },
        { kind: "example", text: "Among the divisors of 12, 12 is the greatest and 1 is the least. Take both away, and 4 and 6 are maximal, 2 and 3 are minimal, and there is no greatest or least element any more." },
      ],
      ideas: [
        { idea: "reading a Hasse diagram", questions: [
          {
            ask: "This is the Hasse diagram of “divides” on {2, 3, 4, 6, 8, 12}. List its minimal and its maximal elements, and explain why it has no greatest element.", figure: divides,
            points: [["The minimal elements are 2 and 3", 1, /minimal\W+([^.]{0,20}\W)?2( and |, | & )3\b|2( and |, | & )3[^.]{0,15}minimal/i], ["The maximal elements are 8 and 12", 1, /maximal\W+([^.]{0,20}\W)?8( and |, | & )12\b|8( and |, | & )12[^.]{0,15}maximal/i], ["A greatest element would have to be above every other element", 1, /(above|multiple|divide|bigger|related)[^.]{0,25}(every|all|other)|(every|all|both)[^.]{0,30}(above|divide)/i], ["Neither 8 nor 12 is above the other", 1, /8[^.]{0,25}(not|n't|n’t|nor)[^.]{0,20}12|12[^.]{0,25}(not|n't|n’t)[^.]{0,20}8|neither|can('t|not|’t) be compared|incomparable/i]],
            model: "The minimal elements are 2 and 3, and the maximal elements are 8 and 12. A greatest element would have to be above every other element, so every other number would divide it. Neither 8 nor 12 is above the other, because 8 doesn't divide 12, so there is none.",
            weak: "Minimal: 2 and 3. Maximal: 12, because it is the biggest number.",
            good: "Minimal are 2 and 3, maximal are 8 and 12. The greatest would have to be a multiple of all the others, but 8 doesn't divide 12 so neither works.",
          },
          {
            ask: "This is the Hasse diagram of “divides” on {2, 3, 4, 6, 8, 12}. Which pair can't be compared?", figure: divides,
            right: "6 and 8", wrong: ["2 and 12", "3 and 12", "2 and 8"],
            why: "No path leads up from 6 to 8, and 6 doesn't divide 8. In the other pairs a path leads up through a middle element, so the first number divides the second.",
          },
        ] },
      ],
    },
  ],
  related: [
    { text: "A build tool has to put its jobs in one line, although only some of them depend on each other. Finding a total order that agrees with a partial one is called topological sorting.", sourceTitle: "Python documentation: graphlib", sourceUrl: "https://docs.python.org/3/library/graphlib.html" },
  ],
};
