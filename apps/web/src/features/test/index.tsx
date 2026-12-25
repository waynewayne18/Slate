import { Page } from "../../ui/index.tsx";
import type { TabProps } from "../tabs.ts";

export function TestTab({ topic }: TabProps) { return <Page title="Test">{topic.name}</Page>; }
