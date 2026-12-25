import { useEffect, useState } from "react";
import type { TopicDetail } from "@slate/shared";
import { tabs } from "../features/tabs.ts";
import { Await, Blocks, Button, Creature, Icon, Notice } from "../ui/index.tsx";
import { useApi } from "./api-context.tsx";
import { Link, useRouter } from "./router.tsx";
import { useSettings } from "./settings.tsx";
import { useAction, useLoad } from "./use-load.ts";
import "./shell.css";

const POLL_MS = 2500;

/** One topic: the sidebar, how far its preparation has got, and the tab that is open. */
export function Workspace({ topic, tab: tabId }: { topic: string; tab: string }) {
  const api = useApi();
  const { settings } = useSettings();
  const [open, setOpen] = useState(false);
  const load = useLoad(() => api.topic(topic), topic);
  const running = load.data?.build.state === "running";
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(load.reload, POLL_MS);
    return () => clearInterval(timer);
  }, [running, load.reload]);
  const tab = tabs.find((t) => t.id === tabId) ?? tabs[0]!;
  return <div className={settings.sidebarLocked ? "workspace locked" : "workspace"}>
    <Sidebar topic={topic} tab={tab.id} open={open} onClose={() => setOpen(false)} />
    <main>
      <div className="topbar"><Button look="quiet" icon="menu" aria-label="Open the sidebar" aria-expanded={open} onClick={() => setOpen(true)} />{load.data && <><Creature name={load.data.name} size={32} /><strong>{load.data.name}</strong></>}</div>
      <Await load={load}>{(detail) => <><Preparing topic={detail} reload={load.reload} /><tab.Screen key={`${topic}/${tab.id}`} topic={detail} reload={load.reload} /></>}</Await>
    </main>
  </div>;
}

/** Shows only while there is something to prepare. Tabs work with whatever is ready. */
function Preparing({ topic, reload }: { topic: TopicDetail; reload: () => void }) {
  const api = useApi();
  const { build } = topic;
  const start = useAction(async () => { await api.build(topic.id); reload(); });
  const waiting = topic.sources.some((s) => !topic.outline.sourceIds.includes(s.id));
  if (build.state === "running") return <div className="building" role="status"><Blocks value={build.done} max={build.total} count={24} label={`${build.done} of ${build.total} parts ready`} /><p className="soft small">{build.step}. {build.done > 0 ? `${build.done} of ${build.total} parts are ready to use.` : "This takes a few minutes, and you can leave it running."}</p></div>;
  if (build.state !== "failed" && !waiting) return null;
  return <div className="building"><Notice role={build.state === "failed" ? "alert" : "status"}><div className="row">{start.error ?? build.error ?? "There is new material that hasn't been turned into questions yet."}<Button look="primary" disabled={start.busy} onClick={start.run}>{build.state === "failed" ? "Carry on" : "Prepare it"}</Button></div></Notice></div>;
}

function Sidebar({ topic, tab, open, onClose }: { topic: string; tab: string; open: boolean; onClose: () => void }) {
  const api = useApi(), router = useRouter();
  const { settings, change } = useSettings();
  const topics = useLoad(api.topics, `sidebar/${topic}`);
  const current = topics.data?.find((t) => t.id === topic);
  const locked = settings.sidebarLocked;
  return <div className={open ? "edge open" : "edge"} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }} onKeyDown={(e) => { if (e.key === "Escape") onClose(); }}>
    <nav className="sidebar" aria-label="Topic and tabs">
      <div className="sidebar-top">
        <label className="switcher"><Creature name={current?.name ?? topic} size={40} fill={current && current.coverage.total ? current.coverage.covered / current.coverage.total : 0} /><strong>{current?.name ?? ""}</strong><span className="sr">Switch topic</span>
          <select value={topic} onChange={(e) => router.go({ screen: "topic", topic: e.target.value, tab })}>{topics.data?.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
        <Button look="quiet" icon={locked ? "locked" : "unlocked"} aria-pressed={locked} aria-label={locked ? "Let the sidebar hide" : "Keep the sidebar open"} onClick={() => change({ sidebarLocked: !locked })} />
      </div>
      {tabs.map((t) => <Link key={t.id} className="tab" to={{ screen: "topic", topic, tab: t.id }} aria-current={t.id === tab ? "page" : undefined} onClick={onClose}><Icon name={t.icon} />{t.label}</Link>)}
      <div className="sidebar-end"><Link className="tab" to={{ screen: "home" }}><Icon name="topics" />All topics</Link><Link className="tab" to={{ screen: "settings" }}><Icon name="settings" />Settings</Link></div>
    </nav>
  </div>;
}
