import { useState } from "react";
import type { Figure } from "@slate/shared";
import { OutsideLink } from "../outside-link.tsx";

const SMALLEST = 320, TALLEST = 640;
/** The size it was drawn at. A drawing that only has a viewBox has no size of its own, so its labels could end up any size. */
function drawnSize(svg: string): { width: number; ratio: number } {
  const [, width, height] = (/viewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(svg) ?? []).map(Number);
  return width && height ? { width: Math.max(SMALLEST, width), ratio: width / height } : { width: SMALLEST, ratio: 1 };
}

/** Where it can still be read: beside the text in most windows (`narrow`), beside it only where there is room to spare (`wide`), or at the full width. */
export function roomFor(figure: Figure): string {
  if (figure.kind === "image") return "narrow wide";
  const { width, ratio } = drawnSize(figure.svg), shown = Math.min(width, TALLEST * ratio);
  return shown <= 420 ? "narrow" : shown <= 680 ? "wide" : "";
}

/** A drawing is markup from an AI, so it is only ever shown as a picture, where nothing inside it can run. */
export function FigureView({ figure }: { figure: Figure }) {
  const [broken, setBroken] = useState(false);
  if (broken) return <figure className="figure broken"><p>This figure can't be shown. {figure.alt && `It is described as: ${figure.alt}`}</p></figure>;
  return <figure className={`figure ${figure.kind}`}>
    {figure.kind === "svg"
      ? <img src={`data:image/svg+xml,${encodeURIComponent(figure.svg.toWellFormed())}`} width={drawnSize(figure.svg).width} alt={figure.alt} onError={() => setBroken(true)} />
      : <><img src={figure.url} alt={figure.alt} onError={() => setBroken(true)} /><figcaption className="small soft"><OutsideLink href={figure.creditUrl}>{figure.credit}</OutsideLink></figcaption></>}
  </figure>;
}
