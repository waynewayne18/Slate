import { Page } from "../../ui/index.tsx";
import type { TabProps } from "../tabs.ts";

export function MaterialTab({ topic }: TabProps) { return <Page title="Material">{topic.name}</Page>; }
