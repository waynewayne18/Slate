import type { ComponentType } from "react";
import type { TopicDetail } from "@snow/shared";
import type { IconName } from "../ui/art.tsx";
import { Flashcards } from "./flashcards/index.tsx";
import { GamesTab } from "./games/index.tsx";
import { WhatYouKnow } from "./know/index.tsx";
import { MaterialTab } from "./material/index.tsx";
import { ProgressTab } from "./progress/index.tsx";
import { Quickfire } from "./quickfire/index.tsx";
import { Revise } from "./revise/index.tsx";
import { SnowMdTab } from "./snow-md/index.tsx";
import { SmartQuestions } from "./smart/index.tsx";
import { TestTab } from "./test/index.tsx";
import { TimerTab } from "./timer/index.tsx";

/** What every tab is given. It loads anything else it needs with `useApi`. */
export interface TabProps { topic: TopicDetail; /** Call after changing the topic's material or name. */ reload: () => void }

/** The sidebar, in order. A new tab is a new folder and one line here. The first one opens by default. */
export const tabs: { id: string; label: string; icon: IconName; Screen: ComponentType<TabProps>; /** Being there for a while is studying, though nothing is answered. */ reading?: true; /** Not for one topic alone, so it stands at the bottom with Settings. */ everywhere?: true }[] = [
  { id: "smart", label: "Smart questions", icon: "smart", Screen: SmartQuestions },
  { id: "know", label: "What you know", icon: "edit", Screen: WhatYouKnow },
  { id: "quickfire", label: "Quickfire", icon: "quickfire", Screen: Quickfire },
  { id: "flashcards", label: "Flashcards", icon: "flashcards", Screen: Flashcards, reading: true },
  { id: "revise", label: "Revise", icon: "revise", Screen: Revise, reading: true },
  { id: "test", label: "Test", icon: "test", Screen: TestTab },
  { id: "timer", label: "Timer", icon: "timer", Screen: TimerTab },
  { id: "progress", label: "Progress", icon: "progress", Screen: ProgressTab },
  { id: "material", label: "Material", icon: "material", Screen: MaterialTab },
  { id: "snow-md", label: "snow.md", icon: "instructions", Screen: SnowMdTab, everywhere: true },
  { id: "games", label: "Minigames", icon: "games", Screen: GamesTab, everywhere: true },
];
