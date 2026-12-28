import { drawing } from "../../sample.ts";

export const handshake = drawing(520, 300,
  "Sequence diagram of a client and a server. First the client sends SYN with sequence number 4200. Then a message from the server to the client is marked with a question mark. Last, the client sends ACK with acknowledgement number 9101.",
  `<g font-weight="bold"><text x="90" y="30">Client</text><text x="430" y="30">Server</text></g>
  <g stroke="#000" stroke-width="2"><path d="M90 42V288M430 42V288"/><path d="M90 66 427 106" marker-end="url(#head)"/><path d="M90 216 427 256" marker-end="url(#head)"/></g>
  <path d="M430 136 93 176" stroke="#ff4fa0" stroke-width="4" stroke-dasharray="10 6" marker-end="url(#head)"/>
  <text x="260" y="76" transform="rotate(6.8 260 76)">SYN, seq = 4200</text>
  <circle cx="260" cy="156" r="19" fill="#fff" stroke="#ff4fa0" stroke-width="4"/><text x="260" y="164" font-size="22" font-weight="bold">?</text>
  <text x="260" y="226" transform="rotate(6.8 260 226)">ACK, ack = 9101</text>`);

const windows = [1, 2, 4, 8, 16, 17, 18, 19, 20, 10, 11, 12, 13, 14, 1, 2, 4, 7];
const x = (round: number) => 60 + (round - 1) * 28, y = (segments: number) => 280 - segments * 12;
export const congestionWindow = drawing(570, 340,
  `Graph of the congestion window in segments against the round. The values from round 1 to round 18 are ${windows.join(", ")}.`,
  `<g stroke="#ccc">${[5, 10, 15, 20].map((n) => `<path d="M46 ${y(n)}H550"/>`).join("")}</g>
  <path d="M46 28V280H550" fill="none" stroke="#000" stroke-width="2"/>
  <g font-size="13" text-anchor="end">${[0, 5, 10, 15, 20].map((n) => `<text x="38" y="${y(n) + 5}">${n}</text>`).join("")}</g>
  <g font-size="13">${windows.map((_, i) => `<text x="${x(i + 1)}" y="299">${i + 1}</text>`).join("")}</g>
  <polyline points="${windows.map((w, i) => `${x(i + 1)},${y(w)}`).join(" ")}" fill="none" stroke="#3d8bff" stroke-width="3"/>
  ${windows.map((w, i) => `<rect x="${x(i + 1) - 4}" y="${y(w) - 4}" width="8" height="8"/>`).join("")}
  <text x="300" y="328">Round</text><text x="50" y="18" text-anchor="start">Congestion window (segments)</text>`);

const grown = [1, 2, 4, 8, 9, 10, 11, 5, 6];
export const growth = drawing(480, 260,
  `Bars for the congestion window in rounds 1 to 9: ${grown.join(", ")}. It doubles up to 8, then grows by one, and is halved after round 7.`,
  `${grown.map((w, i) => `<rect x="${38 + i * 46}" y="${200 - w * 14}" width="36" height="${w * 14}" fill="${i < 4 ? "#3d8bff" : i < 7 ? "#ff4fa0" : "#000"}"/><text x="${56 + i * 46}" y="${192 - w * 14}">${w}</text>`).join("")}
  <path d="M28 201H452" stroke="#000" stroke-width="2"/>
  <g font-size="14"><text x="125" y="226">doubles</text><text x="286" y="226">plus one</text><text x="401" y="226">halved</text><text x="240" y="252">Round 1 to 9</text></g>`);

const box = (cx: number, cy: number, width: number, name: string, stroke = "#000") => `<rect x="${cx - width / 2}" y="${cy - 20}" width="${width}" height="40" fill="#fff" stroke="${stroke}" stroke-width="${stroke === "#000" ? 2 : 4}"/><text x="${cx}" y="${cy + 6}">${name}</text>`;
export const twoSubnets = drawing(660, 330,
  "Network diagram. A router joins two networks through its addresses 172.16.5.1 and 172.16.5.129. The left-hand network is 172.16.5.0/25. Its switch connects host A, 172.16.5.20, and host B, 172.16.5.140. The right-hand network is 172.16.5.128/25. Its switch connects host C, 172.16.5.150.",
  `<path d="M330 60 170 140 90 250M170 140 250 250M330 60 520 140V250" fill="none" stroke="#000" stroke-width="2"/>
  ${box(330, 50, 110, "Router")}${box(170, 145, 90, "Switch")}${box(520, 145, 90, "Switch")}
  ${box(90, 250, 90, "Host A")}${box(250, 250, 90, "Host B", "#ff4fa0")}${box(520, 250, 90, "Host C")}
  <g font-size="14"><text x="214" y="86" text-anchor="end">172.16.5.1</text><text x="452" y="86" text-anchor="start">172.16.5.129</text>
  <text x="90" y="292">172.16.5.20 /25</text><text x="250" y="292">172.16.5.140 /25</text><text x="520" y="292">172.16.5.150 /25</text></g>
  <g font-weight="bold"><text x="60" y="24" text-anchor="start">172.16.5.0/25</text><text x="600" y="24" text-anchor="end">172.16.5.128/25</text></g>`);

const at: Record<string, [number, number]> = { A: [50, 150], B: [180, 50], C: [180, 250], D: [350, 50], E: [350, 250], F: [480, 150] };
const links: [string, string, number][] = [["A", "B", 2], ["A", "C", 5], ["B", "C", 2], ["B", "D", 6], ["C", "D", 3], ["C", "E", 4], ["D", "F", 2], ["E", "F", 3]];
export const sixRouters = drawing(530, 300,
  `Network of six routers, A to F, with a cost on each link: ${links.map(([a, b, cost]) => `${a} to ${b} costs ${cost}`).join(", ")}.`,
  links.map(([a, b, cost]) => {
    const [ax, ay] = at[a]!, [bx, by] = at[b]!, cx = (ax + bx) / 2, cy = (ay + by) / 2;
    return `<path d="M${ax} ${ay} ${bx} ${by}" stroke="#000" stroke-width="2"/><rect x="${cx - 12}" y="${cy - 13}" width="24" height="26" fill="#fff"/><text x="${cx}" y="${cy + 6}">${cost}</text>`;
  }).join("")
  + Object.entries(at).map(([name, [cx, cy]]) => `<circle cx="${cx}" cy="${cy}" r="22" fill="${name === "A" ? "#3d8bff" : name === "F" ? "#ff4fa0" : "#fff"}" stroke="#000" stroke-width="2"/><text x="${cx}" y="${cy + 6}" font-weight="bold">${name}</text>`).join(""));
