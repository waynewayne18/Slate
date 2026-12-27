import type { ReactNode } from "react";
import { TUTOR, type Mood } from "@slate/shared";
import { faces } from "../../art/moods.ts";
import { Creature } from "../art.tsx";
import "./perry.css";

/** The tutor's own creature, the same in every topic, with the face of its mood. */
export const Perry = ({ mood = "calm", size }: { mood?: Mood | undefined; size: number }) => <Creature name={TUTOR} size={size} fill={0.5} face={mood === "calm" ? undefined : faces[mood]} {...(MOVES.has(mood) ? { motion: "hop" } : {})} />;
const MOVES: ReadonlySet<Mood> = new Set(["excited", "glad", "cross"]);

/** Perry and what Perry says. */
export const PerrySays = ({ mood, children }: { mood: Mood; children: ReactNode }) => <p className="perry-says"><Perry mood={mood} size={64} /><span><span className="sr">{TUTOR} says: </span>{children}</span></p>;
