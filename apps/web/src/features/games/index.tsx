import { useEffect, useRef, useState } from "react";
import { TUTOR } from "@slate/shared";
import { digits } from "../../app/clock/clock.ts";
import { useSettings } from "../../app/settings.tsx";
import { Page } from "../../ui/index.tsx";
import type { TabProps } from "../tabs.ts";
import { RULE, useAllowance } from "./allowance.ts";
import { brush } from "./canvas.ts";
import { dinosaur } from "./dinosaur.ts";
import type { Game } from "./game.ts";
import { Play, useRecord, useWins } from "./play.tsx";
import { pong } from "./pong.ts";
import { snake } from "./snake.ts";
import "./games.css";

/** The hub, in order. A new game is a file with its rules and one more name here. */
const games: readonly Game[] = [pong, snake, dinosaur];

/** Something for a break: every minigame in a grid, or the one that is being played. */
export function GamesTab({ topic }: TabProps) {
  const [open, setOpen] = useState<string>(), game = games.find((g) => g.id === open);
  if (game) return <Play key={game.id} game={game} topic={topic.id} onLeave={() => setOpen(undefined)} />;
  return <Page title="Minigames" wide>
    <Today />
    <ul className="games">{games.map((one) => <li key={one.id}><Tile game={one} onOpen={() => setOpen(one.id)} /></li>)}</ul>
  </Page>;
}

/** What is left of today's break, and who is ahead. */
function Today() {
  const { today } = useAllowance(), [wins] = useWins(pong.id);
  return <div className="game-today">
    <dl>
      <div><dt>Left today</dt><dd>{today ? digits({}, today.left * 1000) : "-:--"}</dd></div>
      <div><dt>Games you won</dt><dd>{wins.you}</dd></div>
      <div><dt>Games {TUTOR} won</dt><dd>{wins.perry}</dd></div>
    </dl>
    <p className="soft">{RULE}</p>
  </div>;
}

function Tile({ game, onOpen }: { game: Game; onOpen: () => void }) {
  const { settings: { theme, colors } } = useSettings(), [record] = useRecord(game.id), canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => { brush(canvas.current!, game)((pen) => game.draw(pen, game.sample(Math.random))); }, [game, theme, colors]);
  return <button type="button" className="game panel" onClick={onOpen}>
    <span className="game-picture"><canvas ref={canvas} aria-hidden="true" /></span>
    <strong className="pixel">{game.name}</strong><span>{game.about}</span>
    <span className="soft small">{record ? `${game.record.name}: ${record.toLocaleString("en-GB")}` : "Not played yet"}</span>
  </button>;
}
