import { useState, type DragEvent, type ReactNode } from "react";

/** Marks a topic that is being dragged, so that nothing else can be dropped on a folder. */
const TOPIC = "application/x-slate-topic";

export function startDrag(e: DragEvent, topic: string): void {
  e.dataTransfer.setData(TOPIC, topic);
  e.dataTransfer.effectAllowed = "move";
}

/** Somewhere to drop a topic. */
export function DropPlace({ onDrop, children }: { onDrop: (topic: string) => void; children: ReactNode }) {
  const [over, setOver] = useState(false);
  return <section className={over ? "home-folder over" : "home-folder"}
    onDragOver={(e) => { if (e.dataTransfer.types.includes(TOPIC)) { e.preventDefault(); setOver(true); } }}
    onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false); }}
    onDrop={(e) => { const topic = e.dataTransfer.getData(TOPIC); setOver(false); if (topic) { e.preventDefault(); onDrop(topic); } }}>{children}</section>;
}
