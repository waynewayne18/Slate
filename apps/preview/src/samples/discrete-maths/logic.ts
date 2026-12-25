import type { SampleCategory } from "../../sample.ts";

export const logic: SampleCategory = {
  name: "Logic",
  source: "Lecture 1 logic.pdf",
  concepts: [
    {
      name: "Implication", summary: "When p → q is true, and how it relates to its converse and contrapositive.",
      cards: [
        ["When is p → q false?", "Only when p is true and q is false."],
        ["What is the contrapositive of p → q, and how do the two compare?", "¬q → ¬p. They are equivalent."],
        ["How do you write p → q with only ¬ and ∨?", "¬p ∨ q"],
      ],
      notes: [
        { kind: "paragraph", text: "p → q is a promise: whenever p is true, q is true as well. The promise is broken in one case only, when p is true and q is false. If p is false, the promise was never put to the test, so p → q counts as true. This is called vacuously true." },
        { kind: "code", text: "p  q  |  p → q   ¬p ∨ q   ¬q → ¬p\nT  T  |    T        T         T\nT  F  |    F        F         F\nF  T  |    T        T         T\nF  F  |    T        T         T" },
        { kind: "paragraph", text: "The three columns on the right agree in every row, so these formulas are equivalent. The last one is the contrapositive. It is often easier to prove than p → q itself." },
        { kind: "bullets", items: ["Contrapositive, ¬q → ¬p: equivalent to p → q.", "Converse, q → p: not equivalent to p → q.", "Inverse, ¬p → ¬q: not equivalent to p → q either. It is the contrapositive of the converse."] },
        { kind: "example", text: "“If a shape is a square, it has four sides” is true. Its converse, “if a shape has four sides, it is a square”, is false, because a long rectangle has four sides too. Its contrapositive, “if a shape doesn't have four sides, it isn't a square”, is true." },
        { kind: "added", text: "Look out for the wording. “p only if q” means p → q, but “p if q” means q → p." },
      ],
      ideas: [
        { idea: "the converse and the contrapositive", questions: [
          {
            ask: "Which statement always has the same truth value as “if the server is down, the page doesn't load”?",
            right: "If the page loads, the server isn't down",
            wrong: ["If the page doesn't load, the server is down", "If the server isn't down, the page loads", "The server is down and the page loads"],
            why: "This is the contrapositive, ¬q → ¬p. The page might also fail to load for another reason, so neither the converse nor the inverse follows. “The server is down and the page loads” is the negation.",
          },
          {
            ask: "Write the converse and the contrapositive of “if it rains, the match is cancelled”. Say which of the two is equivalent to the original. Then describe a day on which the original is true but the other one is false.",
            points: [["Converse: if the match is cancelled, it rains", 1, /(match|it|game) (is|was|gets|has been) (cancelled|called off)[^.]{0,20}\brain/i], ["Contrapositive: if the match isn't cancelled, it doesn't rain", 1, /(not|n't) (cancelled|called off)[^.]{0,25}(not|n't|no|dry)/i], ["The contrapositive is the one that is equivalent", 1, /contrapositive[^.]{0,120}(equivalent|same|matches)|(equivalent|same)[^.]{0,60}contrapositive/i], ["On a dry day, the match is cancelled for some other reason", 1, /(another|other|different) (reason|cause)|(snow|ill|sick|flood|dry|sunny|frost)\w*/i]],
            model: "Converse: if the match is cancelled, it rains. Contrapositive: if the match isn't cancelled, it doesn't rain. The contrapositive is equivalent to the original. The converse is false on a dry day when the match is cancelled for another reason, such as a player's injury. The original is still true then.",
            weak: "Converse: if the match is cancelled, it rains. Contrapositive: if it doesn't rain, the match isn't cancelled.",
            good: "Converse = if the match is cancelled then it's raining. Contrapositive = if the match isn't cancelled then it's not raining, and that's the equivalent one. If the pitch is frozen on a dry day the match is off, so the converse is false.",
          },
        ] },
        { idea: "when an implication is true", questions: [
          {
            ask: "p is false and q is true. Which of these is false?",
            right: "q → p", wrong: ["p → q", "p ∨ q", "¬p ∨ ¬q"],
            why: "q → p goes from something true to something false, which is the only way for an implication to fail.",
          },
          {
            ask: "Someone says: “If 7 is even, then I am the King of Spain.” Explain why this counts as true in propositional logic, and name this kind of truth.",
            points: [["The first part is false: 7 is odd", 1, /7 is(n't| not|n’t) even|7 is odd|(first|hypothesis|left|premise|antecedent|\bif\b|\bp\b)[^.]{0,30}(false|not true|untrue)/i], ["An implication is only false when its first part is true and its second part is false", 1, /(only|unless|except)[^.]{0,80}(true|false)[^.]{0,60}(false|true)/i], ["It is vacuously true", 1, /vacuous/i]],
            model: "An implication is false only when its first part is true and its second part is false. Here the first part, “7 is even”, is false, so the implication can't be false. It is vacuously true.",
            weak: "It's true because the first part is false.",
            good: "7 isn't even, so the hypothesis is false. p → q can only fail if p is true and q is false, so this is vacuously true.",
          },
        ] },
      ],
    },
    {
      name: "Quantifiers", summary: "Saying “for all” and “there exists” exactly, and why their order matters.",
      cards: [
        ["What is ¬∀x P(x) equivalent to?", "∃x ¬P(x)"],
        ["What is ¬∃x P(x) equivalent to?", "∀x ¬P(x)"],
        ["How do you show that ∀x P(x) is false?", "Give one counterexample: a single x for which P(x) is false."],
      ],
      notes: [
        { kind: "paragraph", text: "∀x P(x) says that P holds for every x. ∃x P(x) says that it holds for at least one. Neither means anything until you know the domain, which is the set that x comes from." },
        { kind: "bullets", items: ["One counterexample shows that ∀x P(x) is false.", "One example shows that ∃x P(x) is true.", "To negate a quantifier, swap it and move ¬ inside: ¬∀x P(x) ⇔ ∃x ¬P(x), and ¬∃x P(x) ⇔ ∀x ¬P(x)."] },
        { kind: "code", text: "  ¬∀x ∃y (x < y)\n⇔ ∃x ¬∃y (x < y)\n⇔ ∃x ∀y ¬(x < y)\n⇔ ∃x ∀y (x ≥ y)" },
        { kind: "paragraph", text: "The order matters when the quantifiers are different. In ∀x ∃y, you choose y after you have seen x, so every x can have a y of its own. In ∃y ∀x, a single y has to work for every x." },
        { kind: "example", text: "Over all people, ∀x ∃y “y is the mother of x” says that everyone has a mother. ∃y ∀x “y is the mother of x” says that one person is everybody's mother." },
        { kind: "added", text: "SQL has EXISTS but no “for all”. You write it as a double negative, with one NOT EXISTS inside another: there is no x for which it fails.", sourceTitle: "MySQL manual: subqueries with EXISTS or NOT EXISTS", sourceUrl: "https://dev.mysql.com/doc/refman/8.4/en/exists-and-not-exists-subqueries.html" },
      ],
      ideas: [
        { idea: "negating a quantified statement", questions: [
          {
            ask: "Over the real numbers, what is the negation of ∀x ∃y (x < y)?",
            right: "∃x ∀y (x ≥ y)", wrong: ["∃x ∀y (x < y)", "∀x ∃y (x ≥ y)", "∃x ∃y (x ≥ y)"],
            why: "Moving ¬ inwards swaps each quantifier that it passes, and then negates x < y, which gives x ≥ y.",
          },
          {
            ask: "Let S(x) mean “student x has submitted the coursework”. Rewrite ¬∀x S(x) so that no ¬ stands in front of a quantifier, and say in words what it means. Then explain how this differs from saying that nobody has submitted.",
            points: [["∃x ¬S(x)", 1, /∃\s*x[\s:.,(]*[¬~!]\s*S|(there )?exists[^.]{0,25}not/i], ["At least one student hasn't submitted", 1, /(at least one|some|someone|somebody|one or more|a student)[^.]{0,40}(n't|not|n’t)/i], ["“Nobody has submitted” is ∀x ¬S(x)", 1, /∀\s*x[\s:.,(]*[¬~!]/], ["That is a stronger claim: one submission makes it false, but ∃x ¬S(x) can still be true", 1, /stronger|(even|just|only) one|(others|some|rest)[^.]{0,20}(may|might|could|can) (still )?have/i]],
            model: "¬∀x S(x) ⇔ ∃x ¬S(x): at least one student hasn't submitted. “Nobody has submitted” is ∀x ¬S(x). That is a stronger claim. If one student submits and another doesn't, ∃x ¬S(x) is true but ∀x ¬S(x) is false.",
            weak: "∃x ¬S(x). It means that somebody hasn't submitted.",
            good: "∃x ¬S(x), so there's at least one student who has not submitted. Nobody would be ∀x ¬S(x), which is stronger, because with ∃ some of the others may have handed it in.",
          },
        ] },
        { idea: "the order of quantifiers", questions: [
          {
            ask: "Over the integers, which of these is true?",
            right: "∀x ∃y (x + y = 0)", wrong: ["∃y ∀x (x + y = 0)", "∃y ∀x (y > x)", "∀x ∀y (x + y = 0)"],
            why: "For every x you can choose y = −x. The other three would need one y, or every y, to work for all x at once.",
          },
          {
            ask: "Take the natural numbers ℕ = {0, 1, 2, …}. Say whether each statement is true or false, and justify your answers.\n(a) ∀x ∃y (y > x)\n(b) ∃y ∀x (y > x)",
            points: [["(a) is true", 1, /\ba\b\)?[^.\n]{0,25}\btrue/i], ["For any x, the number x + 1 is greater", 1, /x\s*\+\s*1|\bnext\b|one (more|bigger|larger|greater)|always a (bigger|larger|greater)/i], ["(b) is false", 1, /\bb\b\)?[^.\n]{0,25}\bfalse/i], ["A y greater than every number would have to be greater than itself", 1, /itself|x\s*=\s*y|y\s*\+\s*1|y\s*>\s*y|no (largest|biggest|greatest)/i]],
            model: "(a) is true. Whatever x is, take y = x + 1. (b) is false. It claims that one y is greater than every natural number, but then y would have to be greater than itself: take x = y.",
            weak: "(a) is true because there is always a bigger number. (b) is true as well for the same reason.",
            good: "(a) true, just pick y = x + 1. (b) false because there's no largest natural number, y + 1 would beat it.",
          },
        ] },
      ],
      spare: [
        { idea: "putting English into quantifiers", questions: [
          {
            ask: "Over the positive integers, let P(x) mean “x is prime” and O(x) mean “x is odd”. Which formula says “every prime greater than 2 is odd”?",
            right: "∀x ((P(x) ∧ x > 2) → O(x))", wrong: ["∀x (P(x) ∧ x > 2 ∧ O(x))", "∃x (P(x) ∧ x > 2 ∧ O(x))", "∀x (O(x) → (P(x) ∧ x > 2))"],
            why: "“Every A is B” is ∀x (A(x) → B(x)). With ∧ it would claim that every positive integer is an odd prime greater than 2.",
          },
          {
            ask: "Let R(s, b) mean “student s has read book b”. Write “no student has read every book” with quantifiers in two ways: once starting with ¬∃, and once with ¬ only in front of R. Say how you get from one to the other.",
            points: [["¬∃s ∀b R(s, b)", 1, /[¬~!]\s*∃\s*s[\s,.:(]*∀\s*b/], ["∀s ∃b ¬R(s, b)", 1, /∀\s*s[\s,.:(]*∃\s*b[\s,.:(]*[¬~!]/], ["Each quantifier is swapped as ¬ moves past it", 1, /(swap|flip|chang|switch)\w*[^.]{0,60}(¬|not|negat|quantifier|inwards|inside)|(¬|not|negat)\w*[^.]{0,60}(swap|flip|chang|switch)/i]],
            model: "¬∃s ∀b R(s, b) and ∀s ∃b ¬R(s, b). Moving ¬ inwards past a quantifier swaps it: ¬∃s becomes ∀s ¬, and then ¬∀b becomes ∃b ¬.",
            weak: "¬∃s ∀b R(s, b)",
            good: "¬∃s ∀b R(s,b) is the same as ∀s ∃b ¬R(s,b). You flip each quantifier when the ¬ goes past it.",
          },
        ] },
      ],
    },
  ],
  related: [
    { text: "Satisfiability asks whether some choice of true and false makes a formula true. It was one of the first problems shown to be NP-complete.", sourceTitle: "Stephen Cook: The P versus NP problem", sourceUrl: "https://www.claymath.org/wp-content/uploads/2022/06/pvsnp.pdf" },
  ],
};
