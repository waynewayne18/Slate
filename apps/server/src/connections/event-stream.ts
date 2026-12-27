/** What each `data:` line of an event stream holds. `lost` makes the error for a connection that breaks off. */
export async function* readEventStream(response: Response, lost: () => Error): AsyncGenerator<string> {
  let pending = "";
  try {
    for await (const chunk of response.body?.pipeThrough(new TextDecoderStream()) ?? []) {
      const lines = (pending + chunk).split(/\r?\n/);
      pending = lines.pop() ?? "";
      for (const line of lines) if (line.startsWith("data:")) yield line.slice(5).trim();
    }
  } catch { throw lost(); }
}
