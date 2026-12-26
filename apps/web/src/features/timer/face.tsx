import type { ReactNode } from "react";
import { digits, fallen, type Clock } from "../../app/clock/clock.ts";
import { Hourglass } from "../../ui/index.tsx";

/** In pixels. Before a start the choices need the room. */
const CELL = 8, BIG_CELL = 11;

/** The big timer in the middle of the page: an hourglass, the time, and whatever controls it. `ms` is how much has been counted, once it has started. */
export const Face = ({ clock, ms, running = false, children }: { clock: Pick<Clock, "length">; ms?: number; running?: boolean; children: ReactNode }) => <section className="timer-face">
  <Hourglass share={fallen(clock, ms ?? 0)} running={running} cell={ms === undefined ? CELL : BIG_CELL} />
  <p className="timer-digits" role="timer">{digits(clock, ms ?? 0)}</p>
  {children}
</section>;
