import { Page } from "../../ui/index.tsx";
import type { TabProps } from "../tabs.ts";

export function Flashcards({ topic }: TabProps) { return <Page title="Flashcards">{topic.name}</Page>; }
