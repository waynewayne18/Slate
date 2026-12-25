import { Blocks } from "../../ui/index.tsx";
import { standing, type ConceptProgress } from "./standing.ts";

const BLOCKS = 8;

/** Concepts with how their recent answers went, as blocks and in a word. */
export const Concepts = ({ concepts }: { concepts: ConceptProgress[] }) => <ul className="progress-concepts">{concepts.map((concept) => <li key={concept.id}>
  <span>{concept.name}</span>
  <Blocks value={concept.mastery} max={1} count={BLOCKS} label={concept.answered ? `${Math.round(concept.mastery * 100)}% in recent answers` : "No answers yet"} />
  <span>{standing(concept)}</span>
</li>)}</ul>;
