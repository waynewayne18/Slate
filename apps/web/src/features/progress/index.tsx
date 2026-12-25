import { Page } from "../../ui/index.tsx";
import type { TabProps } from "../tabs.ts";

export function ProgressTab({ topic }: TabProps) { return <Page title="Progress">{topic.name}</Page>; }
