import { TUTOR } from "@snow/shared";
import { usePerry } from "../../app/use-perry.ts";
import { Perry } from "../../ui/perry/index.tsx";

/** Perry, under Snow Study's name. When there is something to say, it stands beside the picture or below it. */
export function HomePerry() {
  const { mood, says } = usePerry();
  return <div className="home-perry"><Perry mood={mood} size={64} /><strong>{TUTOR}</strong>{says && <p>{says}</p>}</div>;
}
