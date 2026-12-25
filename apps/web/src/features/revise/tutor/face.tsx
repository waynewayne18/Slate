import { useApi } from "../../../app/api-context.tsx";
import { useLoad } from "../../../app/use-load.ts";
import { Creature } from "../../../ui/index.tsx";

/** The topic's creature, as pink as it is in the row above the page. */
export function Face({ topic, size }: { topic: { id: string; name: string }; size: number }) {
  const api = useApi();
  const coverage = useLoad(() => api.progress(topic.id), topic.id).data?.coverage;
  return <Creature name={topic.name} size={size} fill={coverage?.total ? coverage.covered / coverage.total : 0} />;
}
