import { Page } from "../../ui/index.tsx";
import type { TabProps } from "../tabs.ts";

export function Quickfire({ topic }: TabProps) { return <Page title="Quickfire">{topic.name}</Page>; }
