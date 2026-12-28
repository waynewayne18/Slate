import { maxUploadBytes, SnowError, type Api, type AskEvents, type ErrorKind, type FileData } from "@snow/shared";

/** Reaches Snow Study's server. The screens come from that same server, so only a test needs a `base` address. */
export function httpApi(base = ""): Api {
  const call = async <T>(method: string, path: string, body?: unknown, events?: AskEvents): Promise<T> => {
    const response = await send(`${base}/api${path}`, { method, ...(body === undefined ? {} : asBody(body)) });
    if (response.headers.get("content-type")?.startsWith("application/x-ndjson")) return await follow(response, events) as T;
    // Nothing at all stands for "there isn't one".
    const text = await response.text();
    return (text ? JSON.parse(text) : null) as T;
  };
  const get = <T>(path: string) => call<T>("GET", path);
  const post = <T>(path: string, body: object = {}, events?: AskEvents) => call<T>("POST", path, body, events);
  const download = async (path: string): Promise<FileData> => {
    const response = await send(`${base}/api${path}`, {});
    const name = decodeURIComponent(/filename\*=UTF-8''(\S+)/.exec(response.headers.get("content-disposition") ?? "")?.[1] ?? "Snow Study");
    return { name, type: response.headers.get("content-type") ?? "", data: new Uint8Array(await response.arrayBuffer()) };
  };
  const upload = async <T>(method: string, path: string, { name, type, data }: FileData): Promise<T> => {
    if (data.length > maxUploadBytes) throw new SnowError(`That file is too big. Snow Study takes files of up to ${maxUploadBytes / 1024 ** 2} MB.`, "invalid");
    return call(method, `${path}?${new URLSearchParams({ name, type })}`, data);
  };
  const at = (topic: string, rest = "") => `/topics/${encodeURIComponent(topic)}${rest}`;
  const folder = (id: string) => `/folders/${encodeURIComponent(id)}`;
  const source = (topic: string, id: string, rest: string) => at(topic, `/sources/${encodeURIComponent(id)}/${rest}`);
  const session = (topic: string, id: string, rest: string) => at(topic, `/sessions/${encodeURIComponent(id)}/${rest}`);
  const studyTime = (topic: string, id: string) => at(topic, `/study-times/${encodeURIComponent(id)}`);

  return {
    topics: () => get("/topics"),
    topic: (topic) => get(at(topic)),
    createTopic: (name) => post("/topics", { name }),
    changeTopic: (topic, change) => call("PATCH", at(topic), change),
    removeTopic: (topic) => call("DELETE", at(topic), {}),

    folders: () => get("/folders"),
    createFolder: (name) => post("/folders", { name }),
    renameFolder: (id, name) => call("PATCH", folder(id), { name }),
    removeFolder: (id) => call("DELETE", folder(id), {}),

    addText: (topic, text, name) => post(at(topic, "/texts"), { text, name }),
    addFile: (topic, file) => upload("POST", at(topic, "/files"), file),
    sourceText: async (topic, id) => (await send(`${base}/api${source(topic, id, "text")}`, {})).text(),
    sourceFile: (topic, id) => download(source(topic, id, "file")),
    keepFile: (topic, id, file) => upload("PUT", source(topic, id, "file"), file),
    doubt: (topic) => post(at(topic, "/doubt")),
    build: (topic) => post(at(topic, "/build")),

    cards: (topic) => get(at(topic, "/cards")),
    saveCard: (topic, card) => call("PUT", at(topic, "/cards"), card),
    removeCard: (topic, id) => call("DELETE", at(topic, `/cards/${encodeURIComponent(id)}`), {}),
    cardMarks: (topic) => get(at(topic, "/card-marks")),
    markCard: (topic, id, known) => call("PUT", at(topic, `/card-marks/${encodeURIComponent(id)}`), { known }),
    notes: (topic) => get(at(topic, "/notes")),
    questions: (topic) => get(at(topic, "/questions")),
    writeMore: (topic, more) => post(at(topic, "/more"), more),
    rewrite: (topic, change) => post(at(topic, "/rewrite"), change),
    planChange: (topic, wish) => post(at(topic, "/plan-change"), { wish }),
    exportCards: (topic) => download(at(topic, "/cards.csv")),
    exportNotes: (topic) => download(at(topic, "/notes.pdf")),

    currentSession: (topic, mode) => get(at(topic, `/sessions/current?mode=${mode}`)),
    startSession: (topic, mode, options) => post(at(topic, "/sessions"), { mode, ...options }),
    advance: (topic, id, position, answer) => post(session(topic, id, "advance"), { position, answer }),
    goToStep: (topic, id, position) => post(session(topic, id, "go-to"), { position }),
    saveAnswer: (topic, id, questionId, answer) => call("PUT", session(topic, id, "answers"), { questionId, answer }),
    finishSession: (topic, id) => post(session(topic, id, "finish")),

    quickfire: (topic, from) => get(at(topic, `/quickfire?from=${from}`)),
    answerQuickfire: (topic, questionId, answer) => post(at(topic, "/quickfire"), { questionId, answer }),

    recalls: (topic) => get(at(topic, "/recalls")),
    checkRecall: (topic, written) => post(at(topic, "/recalls"), written),
    correctRecall: (topic, id, conceptId, state) => call("PATCH", at(topic, `/recalls/${encodeURIComponent(id)}`), { conceptId, state }),

    ratings: (topic) => get(at(topic, "/ratings")),
    rate: (topic, rating) => call("PUT", at(topic, "/ratings"), rating),

    attempts: (topic) => get(at(topic, "/attempts")),
    sessions: (topic) => get(at(topic, "/sessions")),
    progress: (topic) => get(at(topic, "/progress")),
    studyTimes: (topic) => get(at(topic, "/study-times")),
    saveStudyTime: (topic, { id, ...time }) => call("PUT", studyTime(topic, id), time),
    removeStudyTime: (topic, id) => call("DELETE", studyTime(topic, id), {}),
    chat: (topic) => get(at(topic, "/chat")),
    ask: (topic, text, events) => post(at(topic, "/chat"), { text }, events),

    perry: () => get("/perry"),
    noteReading: () => post("/perry/reading"),
    snowMd: () => get("/snow-md"),
    saveSnowMd: (text) => call("PUT", "/snow-md", { text }),
    learned: () => post("/snow-md/learned"),
    unlearn: (line) => post("/snow-md/unlearn", { line }),

    settings: () => get("/settings"),
    saveSettings: (change) => call("PATCH", "/settings", change),
    connections: () => get("/connections"),
    connect: (id, key) => post(`/connections/${encodeURIComponent(id)}/connect`, { key }),
    disconnect: (id) => post(`/connections/${encodeURIComponent(id)}/disconnect`),
    about: () => get("/about"),
    lookForUpdate: () => get("/update"),
  };
}

const asBody = (body: unknown): RequestInit => body instanceof Uint8Array
  ? { headers: { "content-type": "application/octet-stream" }, body: body as Uint8Array<ArrayBuffer> }
  : { headers: { "content-type": "application/json" }, body: JSON.stringify(body) };

const notRunning = () => new SnowError("Snow Study isn't running. Start it again, then try this again.", "unavailable");
interface Problem { message: string; kind?: ErrorKind }
/** Without a kind it was a bug, so it isn't dressed up as something the student can put right. */
const toError = ({ message, kind }: Problem) => (kind ? new SnowError(message, kind) : new Error(message));

async function send(address: string, options: RequestInit): Promise<Response> {
  const response = await fetch(address, options).catch(() => { throw notRunning(); });
  if (response.ok) return response;
  throw toError(await response.json().catch(() => { throw notRunning(); }) as Problem);
}

/** Reads a reply that comes line by line, until the line that ends it. */
async function follow(response: Response, events: AskEvents = {}): Promise<unknown> {
  const reader = response.body!.pipeThrough(new TextDecoderStream()).getReader();
  for (let rest = ""; ;) {
    const { done, value } = await reader.read().catch(() => { throw notRunning(); });
    if (done) throw notRunning();
    const lines = (rest + value).split("\n");
    rest = lines.pop()!;
    for (const line of lines.filter(Boolean)) {
      const event = JSON.parse(line) as { text?: string; status?: string; error?: Problem; done?: unknown };
      if (event.text !== undefined) events.onText?.(event.text);
      else if (event.status !== undefined) events.onStatus?.(event.status);
      else if (event.error) throw toError(event.error);
      else return event.done;
    }
  }
}
