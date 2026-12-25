import { Page } from "../../ui/index.tsx";
import type { TabProps } from "../tabs.ts";

export function SmartQuestions({ topic }: TabProps) { return <Page title="Smart questions">{topic.name}</Page>; }
