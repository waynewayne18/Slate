import { Link, useRouter } from "../../app/router.tsx";
import { useSettings } from "../../app/settings.tsx";
import { useAi } from "../../app/use-ai.ts";
import { useTitle } from "../../app/use-title.ts";
import { Button, Icon } from "../../ui/index.tsx";
import { NewVersion } from "../settings/updates.tsx";
import { AddMaterial } from "../material/add-material.tsx";
import { draftFor, useDraft } from "../material/draft.ts";
import { useIncoming } from "../material/use-incoming.ts";
import { HomePerry } from "./perry.tsx";
import { Picture } from "./picture.tsx";
import { ShareSnow } from "./share.tsx";
import { TopBar } from "./top-bar.tsx";
import { Topics } from "./topics.tsx";
import "./home.css";

/** The first screen: somewhere to put new material, then every topic there is. */
export function Home() {
  useTitle();
  const router = useRouter();
  const { settings, change } = useSettings(), { missing } = useAi();
  const draft = draftFor(), dragging = useIncoming(draft), { busy } = useDraft(draft);
  const other = settings.theme === "dark" ? "light" : "dark";
  return <div className="home">
    <TopBar>
      <ShareSnow />
      <Link className="btn quiet" to={{ screen: "settings" }}><Icon name="settings" />Settings</Link>
      <Button look="quiet" icon={other} aria-label={`Use ${other} mode`} onClick={() => change({ theme: other })} />
    </TopBar>
    <main tabIndex={-1}>
      <HomePerry />
      <NewVersion />
      <Picture together={dragging || busy}><AddMaterial draft={draft} title="New topic" action="Make this topic" named dragging={dragging} onAdded={(topic) => router.go({ screen: "topic", topic, tab: "" })}>
        {missing && <>Snow Study needs an AI to write questions and mark answers. <Link to={{ screen: "settings" }}>Connect one for free in Settings</Link></>}
      </AddMaterial></Picture>
      <Topics />
    </main>
  </div>;
}
