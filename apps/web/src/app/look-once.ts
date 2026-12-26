import type { Api, Update } from "@slate/shared";

const asked = new WeakMap<Api, Promise<Update>>();

/** Looks for a new version once for as long as Slate is open, however often a page asks. */
export function lookOnce(api: Api): Promise<Update> {
  const update = asked.get(api) ?? api.lookForUpdate();
  asked.set(api, update);
  return update;
}
