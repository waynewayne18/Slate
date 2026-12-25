import type { Sample } from "../../sample.ts";
import { logic } from "./logic.ts";
import { proof } from "./proof.ts";
import { relations } from "./relations.ts";

export const discreteMaths: Sample = {
  name: "Discrete maths",
  categories: [logic, relations, proof],
  diary: [
    { daysAgo: 14, time: "09:40", add: [logic.name, relations.name] },
    { daysAgo: 14, time: "10:00", smart: "all" },
    { daysAgo: 12, time: "21:15", quickfire: 9 },
    { daysAgo: 10, time: "13:30", test: "untimed" },
    { daysAgo: 8, time: "09:45", add: [proof.name] },
    { daysAgo: 8, time: "10:05", smart: "all" },
    { daysAgo: 7, time: "20:30", quickfire: 8 },
    { daysAgo: 6, time: "16:00", ask: ["What's the difference between maximal and greatest?"] },
    { daysAgo: 4, time: "11:20", test: 45 },
    { daysAgo: 2, time: "19:50", quickfire: 7 },
    { daysAgo: 1, time: "12:10", test: 45 },
  ],
  struggles: ["Partial orders", "Quantifiers"],
};
