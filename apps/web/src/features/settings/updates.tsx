import type { Release, Update } from "@snow/shared";
import { useState } from "react";
import { useApi } from "../../app/api-context.tsx";
import { useSettings } from "../../app/settings.tsx";
import { lookOnce } from "../../app/look-once.ts";
import { useAction, useLoad } from "../../app/use-load.ts";
import { Button, Choice } from "../../ui/index.tsx";
import { OutsideLink } from "../../ui/outside-link.tsx";
import "./settings.css";

/** Whether Snow Study may go online to look for a new version, and a way to look now. */
export function Updates() {
  const api = useApi(), about = useLoad(() => api.about(), "about").data;
  if (about?.store) return <div className="updates"><h3>Updates</h3><p className="soft small">You have version {about.version}. The Microsoft Store keeps Snow Study up to date.</p></div>;
  return about ? <FromGitHub /> : null;
}
function FromGitHub() {
  const api = useApi(), { settings: { lookForUpdates }, change } = useSettings();
  const [update, setUpdate] = useState<Update>();
  const look = useAction(async () => setUpdate(await api.lookForUpdate()));
  return <div className="updates">
    <Choice legend="Updates" value={lookForUpdates ? "open" : "ask"} onChange={(when) => change({ lookForUpdates: when === "open" })} options={[{ value: "ask", label: "Only when I ask" }, { value: "open", label: "Look when Snow Study opens" }]} />
    <p className="soft small">Snow Study goes online to ask GitHub which version is newest. Nothing about you or your work is sent.</p>
    <Button aria-disabled={look.busy} onClick={look.run}>{look.busy ? "Looking" : "Look now"}</Button>
    <div role="status">
      {look.error ?? (update && (update.newer ? <Newer release={update.newer} /> : `You have the newest version, ${update.version}.`))}
    </div>
  </div>;
}

function Newer({ release: { version, page, download } }: { release: Release }) {
  return <div className="updates-newer">
    <p><strong>Snow Study {version} is out.</strong> {download ? "Download it, unzip it and put it where the old one is. Your topics stay as they are." : "There is no download for this copy, because it was built by hand. It has to be built again."}</p>
    <p>{download && <><OutsideLink href={download}>Download it</OutsideLink>{" · "}</>}<OutsideLink href={page}>See what's new</OutsideLink></p>
  </div>;
}

/** Tells of a new version on the first page, if Snow Study may look for one by itself. When it can't look it says nothing, because nobody asked. */
export function NewVersion() {
  const { settings: { lookForUpdates } } = useSettings();
  return lookForUpdates ? <Found /> : null;
}
function Found() {
  const api = useApi(), { settings: { dismissed }, change } = useSettings();
  const newer = useLoad(() => lookOnce(api), "update").data?.newer, message = `version/${newer?.version}`;
  if (!newer || dismissed.includes(message)) return null;
  return <div className="updates-notice notched" role="status"><Newer release={newer} /><Button look="quiet" onClick={() => change({ dismissed: [...dismissed, message] })}>Not now</Button></div>;
}
