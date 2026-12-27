import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useSettings } from "../../app/settings.tsx";
import { useStored } from "../../app/use-kept.ts";
import { Button, Page } from "../../ui/index.tsx";
import { Banter } from "./banter.ts";
import { brush } from "./canvas.ts";
import { Controls } from "./controls.ts";
import type { Game } from "./game.ts";
import { Opponent } from "./opponent.tsx";

/** The longest step a game is given, so that nothing jumps through a wall when the computer is slow. */
const STEP = 1 / 60;
/** How long the end stays before the same key can start again. The student may still be pressing it. */
const PAUSE_MS = 500;
type Phase = "ready" | "playing" | "paused" | "over";

/** Its best result, on this computer. */
export const useRecord = (id: string) => useStored(`games/${id}`, 0);

/** One game on the page. It stops by itself when the student goes elsewhere. */
export function Play({ game, onLeave }: { game: Game; onLeave: () => void }) {
  const { settings: { theme, colors } } = useSettings(), [record, setRecord] = useRecord(game.id);
  const canvas = useRef<HTMLCanvasElement>(null), stage = useRef<HTMLDivElement>(null);
  const [controls] = useState(() => new Controls()), [state, setState] = useState(() => game.start(Math.random));
  const [phase, setPhase] = useState<Phase>("ready"), [score, setScore] = useState(() => game.score(state)), endedAt = useRef(0), [isRecord, setIsRecord] = useState(false);

  // Perry has something to say from the first moment, and after each point.
  const [banter] = useState(() => new Banter(Math.random)), greeting = (fresh: unknown) => game.against && banter.start(game.against(fresh)), [talk, setTalk] = useState(() => greeting(state));

  const begin = () => {
    if (phase === "over") {
      if (performance.now() - endedAt.current < PAUSE_MS) return;
      const fresh = game.start(Math.random);
      setState(fresh); setScore(game.score(fresh)); setIsRecord(false); setTalk(greeting(fresh));
    }
    controls.clear();
    setPhase("playing");
    stage.current?.focus({ preventScroll: true });
  };
  const pause = () => { controls.clear(); setPhase((now) => (now === "playing" ? "paused" : now)); };
  const finish = useEffectEvent(() => {
    const result = game.record.of(state);
    endedAt.current = performance.now();
    setIsRecord(result > record);
    if (result > record) setRecord(result);
    setPhase("over");
  });

  // Drawn again when the colours change too.
  useEffect(() => { brush(canvas.current!, game)((pen) => game.draw(pen, state)); }, [game, state, phase, theme, colors]);
  useEffect(() => {
    if (phase !== "playing") return;
    const paint = brush(canvas.current!, game);
    let last = performance.now(), frame = requestAnimationFrame(function next(now) {
      // After a hiccup it goes on from where it was, and doesn't catch up.
      let left = Math.min(0.1, (now - last) / 1000);
      last = now;
      const input = controls.take();
      for (let pressed = input.pressed; left > 0 && !game.over(state); left -= STEP, pressed = []) game.step(state, Math.min(STEP, left), { ...input, pressed }, Math.random);
      paint((pen) => game.draw(pen, state));
      setScore(game.score(state));
      const said = game.against && banter.hear(game.against(state));
      if (said) setTalk(said);
      if (game.over(state)) finish(); else frame = requestAnimationFrame(next);
    });
    return () => cancelAnimationFrame(frame);
  }, [phase, state, game, controls, banter, theme, colors]);

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    const down = event.type === "keydown", onButton = event.target instanceof HTMLElement && event.target.closest("button, a, input, select, textarea, dialog");
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (phase === "playing") {
      if (down && (event.code === "KeyP" || event.code === "Escape")) return pause();
      if (controls.key(event.code, down)) event.preventDefault();
    } else if (down && !event.repeat && event.code === "Space" && !onButton) { event.preventDefault(); begin(); }
  });
  useEffect(() => {
    const key = (event: KeyboardEvent) => { onKey(event); }, away = () => { pause(); }, hidden = () => { if (document.hidden) pause(); };
    addEventListener("keydown", key); addEventListener("keyup", key); addEventListener("blur", away); document.addEventListener("visibilitychange", hidden);
    return () => { removeEventListener("keydown", key); removeEventListener("keyup", key); removeEventListener("blur", away); document.removeEventListener("visibilitychange", hidden); };
    // `pause` only uses what never changes.
    // oxlint-disable-next-line react/exhaustive-deps
  }, []);

  const playing = phase === "playing";
  return <Page title={game.name} wide focus actions={<><Button onClick={onLeave} icon="games">All minigames</Button><Button icon="pause" disabled={!playing} onClick={pause}>Pause</Button></>}>
    <div className="game-bar pixel"><span>{score}</span><span className="soft">{game.record.name}: {record.toLocaleString("en-GB")}</span></div>
    <div className={talk ? "game-court against" : "game-court"}><div ref={stage} className={playing ? "game-stage playing" : "game-stage"} tabIndex={-1} style={{ aspectRatio: `${game.width} / ${game.height}`, "--ratio": game.width / game.height } as React.CSSProperties}
      onPointerDown={(event) => { if (!playing) return; event.currentTarget.setPointerCapture(event.pointerId); controls.down(event); }}
      onPointerMove={(event) => { if (playing) controls.move(event); }} onPointerUp={() => controls.up()} onPointerCancel={() => controls.up()}>
      <canvas ref={canvas} role="img" aria-label={`${game.name}. ${game.about}`} />
      {!playing && <div className="game-over-it"><div className="panel" aria-live="polite">
        {phase === "over" && <p><strong>{game.end(state)}</strong>{isRecord && ` ${game.record.name === "Best" ? "That's a new best" : `New ${game.record.name.toLowerCase()}`}: ${record.toLocaleString("en-GB")}.`}</p>}
        <Button look="primary" icon="play" onClick={begin}>{phase === "ready" ? "Play" : phase === "paused" ? "Carry on" : "Play again"}</Button>
      </div></div>}
    </div>{talk && <Opponent {...talk} />}</div>
    <p className="soft small"><span className="game-keys">{game.keys} P pauses.</span><span className="game-touch">{game.touch}</span></p>
  </Page>;
}
