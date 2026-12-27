import type { ComponentType } from "react";
import type { PageId } from "../app/router.tsx";
import type { IconName } from "../ui/art.tsx";
import { Ai } from "./ai/index.tsx";
import { Settings } from "./settings/index.tsx";

/** The pages that aren't about one topic, in the order they are listed. A new one is a new folder, its id in `PAGES` and one line here. */
export const pages: { id: PageId; label: string; icon: IconName; Screen: ComponentType }[] = [
  { id: "ai", label: "Your AI", icon: "ai", Screen: Ai },
  { id: "settings", label: "Settings", icon: "settings", Screen: Settings },
];
