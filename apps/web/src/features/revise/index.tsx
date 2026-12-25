import { Page } from "../../ui/index.tsx";
import type { TabProps } from "../tabs.ts";

export function Revise({ topic }: TabProps) { return <Page title="Revise">{topic.name}</Page>; }
