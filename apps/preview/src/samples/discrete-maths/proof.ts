import type { SampleCategory } from "../../sample.ts";

export const proof: SampleCategory = {
  name: "Proof by induction",
  source: "Lecture 3 induction.pdf",
  concepts: [
    {
      name: "Induction", summary: "Proving a statement for every natural number from a base case and a step.",
      cards: [
        ["What are the two parts of a proof by induction?", "The base case, and the inductive step: assume P(k) and show P(k + 1)."],
        ["What is ∑ᵢ₌₁ⁿ i?", "n(n + 1)/2"],
        ["What exactly do you assume in the inductive step?", "That P(k) is true for one k, which could be any number from the base case onwards. This is the inductive hypothesis."],
      ],
      notes: [
        { kind: "paragraph", text: "Induction proves that P(n) is true for every n from some start onwards. It has two parts. In the base case, you show P(n) for the first n. In the inductive step, you take any k, assume P(k), and use it to show P(k + 1). It is like a row of dominoes: the first one falls, and each one knocks over the next." },
        { kind: "code", text: "Claim:        1 + 2 + … + n = n(n + 1)/2 for all n ≥ 1\n\nBase case:    n = 1 gives 1 = 1 · 2/2, which is true.\nHypothesis:   1 + 2 + … + k = k(k + 1)/2\nStep:         1 + 2 + … + k + (k + 1)\n            = k(k + 1)/2 + (k + 1)       by the hypothesis\n            = (k + 1)(k + 2)/2           which is the claim for k + 1" },
        { kind: "bullets", items: ["Say what P(n) is before you start.", "Assume P(k) for one k only. Assuming it for all k is assuming what you want to prove.", "Point out where you use the hypothesis. If you never use it, something is wrong."] },
        { kind: "example", text: "The base case isn't a formality. Take the claim n = n + 1. The step works: add 1 to both sides of k = k + 1 and you get k + 1 = k + 2. But the claim is false for every n, because the first domino never falls." },
        { kind: "added", text: "Induction isn't proved from simpler facts about numbers. It is one of the axioms that Peano used to define the natural numbers.", sourceTitle: "Wolfram MathWorld: Peano's axioms", sourceUrl: "https://mathworld.wolfram.com/PeanosAxioms.html" },
      ],
      ideas: [
        { idea: "the steps of an inductive proof", questions: [
          {
            ask: "You prove by induction that ∑ᵢ₌₁ⁿ i = n(n + 1)/2. In the inductive step, what do you add to both sides of P(k)?",
            right: "k + 1", wrong: ["k", "1", "(k + 1)(k + 2)/2"],
            why: "The sum up to k + 1 has one more term than the sum up to k, and that term is k + 1. (k + 1)(k + 2)/2 is what you should end up with.",
          },
          {
            ask: "Prove by induction that ∑ᵢ₌₁ⁿ (2i − 1) = n² for all n ≥ 1. Set out the base case, the hypothesis and the inductive step, and finish with a conclusion.",
            points: [["Base case: for n = 1 both sides are 1", 1, /base[^.]{0,60}\b1\b/i], ["Hypothesis: the sum of the first k odd numbers is k²", 1, /(assum|suppos|hypothesis)[^.]{0,90}k\s*(²|\^\s*2|\*\*\s*2|squared)/i], ["The next term is 2k + 1", 1, /2k\s*\+\s*1|2\(k\s*\+\s*1\)\s*[-−–]\s*1/i], ["k² + 2k + 1 = (k + 1)²", 1, /\(k\s*\+\s*1\)\s*(²|\^\s*2|\*\*\s*2|squared)/i], ["So P(k) → P(k + 1), and by induction it holds for all n ≥ 1", 1, /(so|hence|therefore|thus|then)[^.]{0,60}(all|every)\b/i]],
            model: "Base case: for n = 1 the sum is 1, and 1² = 1. Hypothesis: assume that ∑ᵢ₌₁ᵏ (2i − 1) = k² for some k ≥ 1. Step: the next term is 2(k + 1) − 1 = 2k + 1. Adding it gives k² + 2k + 1 = (k + 1)², which is the claim for k + 1. So by induction it holds for all n ≥ 1.",
            weak: "Base case: n = 1 gives 1 = 1². Assume it is true for k, so the sum is k². Then it's true for k + 1 as well.",
            good: "Base case n = 1: 1 = 1². Assume the sum up to k is k². Next term is 2(k+1) − 1 = 2k + 1. k² + 2k + 1 = (k + 1)² so it works for k + 1. Therefore true for all n ≥ 1.",
          },
        ] },
        { idea: "what a proof needs besides examples", questions: [
          {
            ask: "Someone shows that P(k) → P(k + 1) for every k ≥ 1, but gives no base case. What have they proved?",
            right: "If P is true for some number, it is true for every larger one",
            wrong: ["P(n) is true for every n ≥ 1", "P(n) is true for every n ≥ 2", "P(n) is false for every n"],
            why: "The step only passes truth along. Without a base case nothing has been shown to be true, although P may still be true.",
          },
          {
            ask: "A student checks that n² + n + 41 is prime for n = 0, 1, …, 10, and concludes that it is prime for every n ≥ 0. Explain what is wrong with this argument. Then use n = 40 to show that the claim is false.",
            points: [["Checking some cases shows nothing about the rest: there is no inductive step", 1, /(no|without|isn't|missing|never|needs?|requires?)[^.]{0,30}(inductive|step|proof|induction|argument)|(only|just|few|some|finite)[^.]{0,40}(case|value|number|example|check)|nothing about/i], ["40² + 40 + 41 = 1681", 1, /\b1,?681\b|40\s*(×|\*|·|x)?\s*\(?41\)?\s*\+\s*41/i], ["1681 = 41 × 41, so it isn't prime", 1, /41\s*(×|\*|·|x|times)\s*41|41\s*(²|\^\s*2|squared)/i]],
            model: "Eleven true cases say nothing about the infinitely many others. A proof would need an inductive step, or another argument that covers every n. For n = 40, the value is 40² + 40 + 41 = 1681 = 41 × 41, which isn't prime.",
            weak: "They only checked a few cases, and that doesn't prove it for all n.",
            good: "Just checking 11 values isn't a proof, as it says nothing about the other numbers. With n = 40 you get 1600 + 40 + 41 = 1681, and that's 41², so it's not prime.",
          },
        ] },
      ],
      spare: [
        { idea: "a claim that doesn't start at 1", questions: [
          {
            ask: "2ⁿ > n² is true for every n from some number onwards. What is the smallest number that works?",
            right: "5", wrong: ["2", "3", "4"],
            why: "It is false for n = 2 (4 and 4), n = 3 (8 and 9) and n = 4 (16 and 16). From n = 5 (32 and 25) it is always true.",
          },
          {
            ask: "Prove by induction that 2ⁿ > n² for all n ≥ 5. You may use that 2k² ≥ (k + 1)² when k ≥ 3.",
            points: [["Base case: 2⁵ = 32 > 25 = 5²", 1, /32\s*>\s*25|32[^.]{0,30}25/], ["Hypothesis: 2ᵏ > k² for some k ≥ 5", 1, /(assum|suppos|hypothesis)[^.]{0,60}k\s*(²|\^\s*2|squared)/i], ["2ᵏ⁺¹ = 2 · 2ᵏ > 2k²", 1, /2\s*(·|×|\*|x|\()\s*2|2k\s*(²|\^\s*2)|doubl/i], ["2k² ≥ (k + 1)², so 2ᵏ⁺¹ > (k + 1)²", 1, /(so|hence|therefore|thus|gives|>)[^.]{0,60}\(k\s*\+\s*1\)\s*(²|\^\s*2|squared)/i]],
            model: "Base case: 2⁵ = 32 > 25 = 5². Hypothesis: assume that 2ᵏ > k² for some k ≥ 5. Step: 2ᵏ⁺¹ = 2 · 2ᵏ > 2k², and 2k² ≥ (k + 1)² because k ≥ 3. So 2ᵏ⁺¹ > (k + 1)², and by induction the claim holds for all n ≥ 5.",
            weak: "Base case: 2⁵ = 32 and 5² = 25, so it is true for 5.",
            good: "n = 5: 32 > 25. Assume 2^k > k². Then 2^(k+1) = 2 × 2^k > 2k² ≥ (k+1)², so 2^(k+1) > (k+1)². So it holds for all n ≥ 5.",
          },
        ] },
      ],
    },
    {
      name: "Strong induction", summary: "Assuming every earlier case, and not only the last one.",
      cards: [
        ["What may you assume in the step of a strong induction?", "P(j) for every j from the base case up to k."],
        ["When does strong induction help?", "When P(k + 1) depends on a case further back than k, such as a factor of k + 1 or half of it."],
      ],
      notes: [
        { kind: "paragraph", text: "In ordinary induction you may only use P(k). In strong induction you assume P(j) for every j from the start up to k, and then show P(k + 1). It can't prove anything that ordinary induction can't, but it is easier when the case you need isn't the one just before." },
        { kind: "example", text: "Every integer n ≥ 2 is a prime or a product of primes. Take k + 1. If it is prime, there is nothing to do. If not, it is a · b, with a and b both between 2 and k. The hypothesis covers both, so each is a prime or a product of primes, and then so is a · b. Knowing it only for k wouldn't have helped." },
        { kind: "paragraph", text: "It is also how you show that a recursive function is right. The function below calls itself with n // 2, which is usually far below n − 1. So the proof assumes that it works for every smaller n:" },
        { kind: "code", text: "def power(x, n):                # x to the power n, for n ≥ 0\n    if n == 0:\n        return 1                # base case\n    half = power(x, n // 2)     # right, by the hypothesis\n    return half * half * (x if n % 2 else 1)" },
        { kind: "paragraph", text: "Check how far back your step reaches. Each Fibonacci number is built from the two before it, so a proof about them usually needs two base cases." },
      ],
      ideas: [
        { idea: "when strong induction is needed", questions: [
          {
            ask: "The proof that every integer n ≥ 2 is a prime or a product of primes uses strong induction. Why isn't it enough to assume the claim for k alone?",
            right: "The factors of k + 1 can be much smaller than k",
            wrong: ["There are infinitely many primes", "The claim has no base case", "k + 1 is never a prime when k is one"],
            why: "If k + 1 = a · b, the step needs the claim for a and for b. They lie somewhere between 2 and k, and k itself never divides k + 1.",
          },
          {
            ask: "Prove by strong induction that every integer n ≥ 2 is a prime or a product of primes. Give the base case and the hypothesis, and treat both cases for k + 1.",
            points: [["Base case: 2 is prime", 1, /\b2\b[^.]{0,20}prime|n\s*=\s*2/i], ["Hypothesis: it holds for every j with 2 ≤ j ≤ k", 1, /(assum|suppos|hypothesis)[^.]{0,80}(every|all|each|up to|≤|<=|between)/i], ["If k + 1 is prime, there is nothing to show", 1, /(if|when|either)[^.]{0,20}(it|k\s*\+\s*1)?[^.]{0,20}prime[^.]{0,40}(done|nothing|finished|holds|true|fine|trivial)/i], ["Otherwise k + 1 = a · b with 2 ≤ a, b ≤ k, and the hypothesis covers both factors", 1, /a\s*(·|×|\*|x)?\s*b\b[^]{0,120}(hypothesis|assum|both|each|covered)/i]],
            model: "Base case: 2 is prime. Hypothesis: assume the claim for every j with 2 ≤ j ≤ k. Now take k + 1. If it is prime, there is nothing to show. If it isn't, then k + 1 = a · b with 2 ≤ a ≤ k and 2 ≤ b ≤ k. By the hypothesis, a and b are each a prime or a product of primes, so a · b is a product of primes.",
            weak: "Base case: 2 is prime. Assume it is true for k. Then k + 1 is either prime or a product of primes.",
            good: "n = 2 is prime. Assume it's true for all numbers from 2 up to k. If k + 1 is prime we're done. If not then k + 1 = a × b where both are smaller than k + 1, so both are products of primes by the assumption, and so is k + 1.",
          },
        ] },
      ],
    },
  ],
  related: [
    { text: "In Lean, a language for writing proofs that a computer can check, every inductive data type that you define brings its own principle of induction with it.", sourceTitle: "Theorem Proving in Lean 4: Inductive types", sourceUrl: "https://lean-lang.org/theorem_proving_in_lean4/Inductive-Types/" },
  ],
};
