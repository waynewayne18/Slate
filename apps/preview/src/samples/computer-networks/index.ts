import type { Sample } from "../../sample.ts";
import { application } from "./application.ts";
import { network } from "./network.ts";
import { transport } from "./transport.ts";

export const computerNetworks: Sample = {
  name: "Computer networks", folder: "Year 2",
  categories: [transport, network, application],
  diary: [
    { daysAgo: 13, time: "16:20", add: [transport.name] },
    { daysAgo: 13, time: "16:45", smart: "all" },
    { daysAgo: 12, time: "19:05", quickfire: 8 },
    { daysAgo: 9, time: "11:10", add: [network.name] },
    { daysAgo: 9, time: "11:30", smart: "all" },
    { daysAgo: 8, time: "18:20", quickfire: 9 },
    { daysAgo: 7, time: "14:00", test: "untimed" },
    { daysAgo: 6, time: "20:10", ask: ["Can you explain slow start?", "What about a timeout, is that different from duplicate ACKs?"] },
    { daysAgo: 5, time: "17:35", quickfire: 10 },
    { daysAgo: 3, time: "10:00", test: 60 },
    { daysAgo: 2, time: "15:15", add: [application.name] },
    { daysAgo: 1, time: "18:40", smart: 17 },
  ],
  struggles: ["Congestion control", "Subnets"],
};
