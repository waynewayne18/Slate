import { TUTOR } from "@slate/shared";
import { Creature } from "../../../ui/index.tsx";

/** The tutor's own creature, the same in every topic. */
export const Face = ({ size }: { size: number }) => <Creature name={TUTOR} size={size} fill={0.5} />;
