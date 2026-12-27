import { TUTOR } from "@slate/shared";
import { Perry } from "../../ui/perry/index.tsx";
import type { Line } from "./banter-lines.ts";

/** Perry beside the court, with the face and the words of the moment. */
export const Opponent = ({ mood, says }: Line) => <aside className="opponent"><Perry mood={mood} size={96} /><strong>{TUTOR}</strong><div aria-live="polite"><p>{says}</p></div></aside>;
