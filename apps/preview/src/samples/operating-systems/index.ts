import type { Sample } from "../../sample.ts";
import { concurrency } from "./concurrency.ts";
import { memory } from "./memory.ts";
import { processes } from "./processes.ts";

export const operatingSystems: Sample = { name: "Operating systems", categories: [processes, concurrency, memory] };
