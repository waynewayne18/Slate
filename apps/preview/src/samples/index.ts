import type { Sample } from "../sample.ts";
import { cellBiology } from "./cell-biology.ts";
import { computerNetworks } from "./computer-networks/index.ts";
import { discreteMaths } from "./discrete-maths/index.ts";
import { operatingSystems } from "./operating-systems/index.ts";

export { databases } from "./databases.ts";
export const samples: Sample[] = [computerNetworks, discreteMaths, operatingSystems, cellBiology];
