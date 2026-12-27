import { useCallback, useState } from "react";
import { useApi } from "../../app/api-context.tsx";
import { studied } from "../../app/clock/clock.ts";
import { useClock } from "../../app/clock/provider.tsx";
import { useLoad, useRepeat } from "../../app/use-load.ts";
import { useStored } from "../../app/use-kept.ts";
import { lastDays } from "../../ui/study-time/days.ts";

/** In seconds: what there is every day, and what each stretch of studying adds to it. */
const DAILY = 10 * 60, STRETCH = 30 * 60, BONUS = 5 * 60;
export const RULE = `You can play for ${DAILY / 60} minutes a day, and ${BONUS / 60} more for every ${STRETCH / 60} minutes on the timer or stopwatch.`;

/** How long can still be played today, in seconds. Once that is nothing, `study` is how much studying it takes to play again. */
export function allowance(studiedToday: number, playedToday: number): { left: number; study: number } {
  const stretches = Math.floor(studiedToday / STRETCH), over = playedToday - DAILY - stretches * BONUS;
  if (over < 0) return { left: -over, study: 0 };
  return { left: 0, study: (stretches + Math.floor(over / BONUS) + 1) * STRETCH - studiedToday };
}

interface Played { /** The day it was, as `toDateString` says it. */ day: string; seconds: number }
const NOTHING: Played = { day: "", seconds: 0 };

/** Today's time for minigames, on this computer. It is undefined until the study times are in. */
export function useAllowance() {
  const api = useApi(), { clock, saves } = useClock(), [played, setPlayed] = useStored("games/played", NOTHING);
  // Snow Study can stay open past midnight.
  const [now, setNow] = useState(() => new Date()), day = now.toDateString();
  useRepeat(useCallback(() => setNow(new Date()), []), 60_000, true);
  // Studying counts in whichever topic it was.
  const { data, error } = useLoad(async () => (await Promise.all((await api.topics()).map(({ id }) => api.studyTimes(id)))).flat(), day, saves);
  const running = clock && !clock.saved && new Date(clock.startedAt).toDateString() === day ? studied(clock) / 1000 : 0;
  return {
    today: data || error ? allowance(lastDays(data ?? [], now, 1)[0]!.seconds + running, played.day === day ? played.seconds : 0) : undefined,
    spend: (seconds: number) => {
      const date = new Date().toDateString();
      setPlayed((before) => ({ day: date, seconds: (before.day === date ? before.seconds : 0) + seconds }));
    },
  };
}
