import type { SampleCategory } from "../../sample.ts";
import { sixRouters, twoSubnets } from "./figures.ts";

export const network: SampleCategory = {
  name: "Network layer",
  source: "Week 4 network layer.pdf",
  intro: [
    { kind: "paragraph", text: "The network layer moves packets between computers that aren't on the same link, by passing them from router to router. IP makes no promises about this. It is called best effort, because a packet can be lost on the way and nobody has to be told." },
  ],
  concepts: [
    {
      name: "Subnets", summary: "How a prefix length splits an IPv4 address into a network part and a host part.",
      cards: [
        ["How many addresses in an IPv4 /26 subnet can be given to hosts?", "62. Six host bits make 2⁶ = 64 addresses, less the network address and the broadcast address."],
        ["How do you find the network address of 10.20.37.200/20?", "Keep the first 20 bits and set the rest to zero:\n```\n10.20.37.200  = 00001010.00010100.0010|0101.11001000\nfirst 20 bits = 00001010.00010100.0010|0000.00000000\n              = 10.20.32.0\n```"],
        ["When does a computer send a packet to its router instead of straight to the destination?", "When the destination is outside its own subnet."],
      ],
      notes: [
        { kind: "paragraph", text: "An IPv4 address is 32 bits, written as four bytes in decimal. The first bits name a network and the rest name a host in it. The prefix length says where the split is. In 192.168.10.77/27 the first 27 bits are the network and the last 5 are the host." },
        { kind: "code", text: "address      192.168.10.77     11000000.10101000.00001010.010|01101\nmask (/27)   255.255.255.224   11111111.11111111.11111111.111|00000\nAND          192.168.10.64     11000000.10101000.00001010.010|00000" },
        { kind: "bullets", items: [
          "With h host bits, a subnet has 2ʰ addresses. All zeros names the network and all ones is the broadcast address, so 2ʰ − 2 are left for hosts.",
          "Subnets of that size start at multiples of 2ʰ. For a /27 that is 0, 32, 64, 96 and so on, so 77 is in the one from 64 to 95.",
          "Every bit added to the prefix cuts the subnet in half.",
        ] },
        { kind: "example", text: "To split a /24 between four departments, use two more bits, because 2² = 4. This makes four /26 subnets, starting at .0, .64, .128 and .192, with room for 62 hosts each." },
        { kind: "paragraph", text: "A computer uses its own prefix to decide where a packet goes first. If the destination is in the same subnet, it sends the packet straight there. If not, it sends it to its router, the default gateway. So a computer with an address from the wrong subnet can't talk to the machine beside it, even though the cable is fine." },
        { kind: "added", text: "On a link with only two ends, such as one between two routers, a /31 is allowed. It has just two addresses and both are given to the routers, so there is none for broadcast.", sourceTitle: "RFC 3021: 31-bit prefixes on point-to-point links", sourceUrl: "https://www.rfc-editor.org/rfc/rfc3021" },
        { kind: "added", text: "A mask byte can only be 0, 128, 192, 224, 240, 248, 252, 254 or 255, because its ones are always on the left." },
      ],
      ideas: [
        { idea: "finding the subnet an address belongs to", questions: [
          {
            ask: "Which subnet does the host 192.168.10.77/27 belong to?",
            right: "192.168.10.64/27", wrong: ["192.168.10.0/27", "192.168.10.96/27", "192.168.10.72/27"],
            why: "A /27 leaves 5 host bits, so subnets start at multiples of 32. 77 lies between 64 and 95.",
          },
          {
            ask: "Host B has been plugged into the left-hand network with the address shown, but it can't reach host A. Explain what is wrong with its address, showing how the /25 prefix divides the addresses. Then give the range of addresses that B could use.", figure: twoSubnets,
            points: [["A /25 leaves 7 host bits, so the last byte is split at 128", 1, /\b(split|divid\w*|half|halves|boundary)\b.*\b12[78]\b|\b0\s*(to|-|–)\s*127\b|\b128 (addresses|to|-|–)/i], ["172.16.5.140 belongs to 172.16.5.128/25, the right-hand network", 1, /\b(right|other|wrong|different|second)\b.{0,12}\b(network|subnet|side|half)/i], ["B thinks that A is on another network, so it sends to a router and not straight to A", 1], ["B needs a free address from 172.16.5.2 to 172.16.5.126", 1, /\b126\b/]],
            model: "A /25 leaves 7 bits for hosts, so 172.16.5.0 to .127 is one subnet and .128 to .255 is another. 172.16.5.140 is in the second, which is the right-hand network. B therefore treats A as being on another network and tries to send through a router, and not straight to A. It needs a free address from 172.16.5.2 to 172.16.5.126, because .1 is the router and .127 is the broadcast address.",
            weak: "Host B's address is in the wrong subnet. It needs a different address that is in the same one as A.",
            good: "/25 splits the last byte in half at 128, so .140 is in the right-hand subnet. B sees A as being on a different network, so it sends to a router and not directly. Give it anything free from .2 to .126 instead.",
          },
        ] },
        { idea: "choosing a prefix for a number of hosts", questions: [
          {
            ask: "What is the smallest IPv4 subnet with room for 100 hosts?",
            right: "/25", wrong: ["/26", "/24", "/27"],
            why: "A /25 has 7 host bits, so 2⁷ − 2 = 126 hosts fit. A /26 has room for only 62. A /24 would work, but it is twice the size it needs to be.",
          },
          {
            ask: "A company is given 198.51.100.0/24 and needs four separate networks of 50 hosts each. Choose a prefix length, show that each network is large enough, and list the four network addresses.",
            points: [["Uses /26, because two more bits make four subnets", 1], ["Each has 2⁶ − 2 = 62 addresses for hosts, which is enough for 50", 1], ["The networks start at .0, .64, .128 and .192", 2, /\b64\b[^]{0,30}\b128\b[^]{0,30}\b192\b/]],
            model: "Two more bits make four subnets, so the prefix is /26. That leaves 6 host bits: 2⁶ − 2 = 62 addresses, which is enough for 50 hosts. The networks are 198.51.100.0/26, 198.51.100.64/26, 198.51.100.128/26 and 198.51.100.192/26.",
            weak: "Use /26, as this gives 4 subnets.",
            good: "/26 gives 4 subnets. 64 − 2 = 62 usable in each, so 50 fits. They are .0, .64, .128 and .192.",
          },
        ] },
      ],
      spare: [
        { idea: "network and broadcast addresses", questions: [
          {
            ask: "What is the broadcast address of 10.8.4.0/23?",
            right: "10.8.5.255", wrong: ["10.8.4.255", "10.8.4.511", "10.8.255.255"],
            why: "A /23 leaves 9 host bits. Setting them all to one fills the last byte and the lowest bit of the third, so 4 becomes 5.",
          },
          {
            ask: "A student gives a laptop the address 192.0.2.63/26. Explain why it doesn't work, and give the range of addresses in this subnet that hosts can use.",
            points: [["A /26 leaves 6 host bits, so this subnet runs from .0 to .63", 1], ["192.0.2.63 is the broadcast address, with every host bit set to one", 1, /broadcast/i], ["Hosts can use 192.0.2.1 to 192.0.2.62", 1, /\b62\b/]],
            model: "A /26 leaves 6 host bits, so this subnet runs from 192.0.2.0 to 192.0.2.63. The last address, .63, has every host bit set to one and is the broadcast address, so no single host can have it. Hosts can use 192.0.2.1 to 192.0.2.62.",
            weak: "63 is the broadcast address so you can't use it.",
            good: "The /26 goes from .0 to .63 because there are 6 host bits, and the last one is the broadcast address. Usable ones are .1 to .62.",
          },
        ] },
      ],
    },
    {
      name: "Forwarding", summary: "How a router chooses the next hop for each packet from its table.",
      cards: [
        ["Which entry does a router use when several match the destination address?", "The one with the longest prefix, because it is the most specific."],
        ["What is the difference between routing and forwarding?", "Routing works out the paths and fills in the table. Forwarding uses the table to move each packet on."],
        ["What is the entry 0.0.0.0/0 for?", "It is the default route. It matches every address, so it is only used when no longer prefix matches."],
      ],
      notes: [
        { kind: "paragraph", text: "Every router has a forwarding table. Each line pairs a prefix with a way out. When a packet arrives, the router compares the destination address with the prefixes and uses the longest one that matches, because that is the most specific." },
        { kind: "code", text: "10.0.0.0/8     eth0\n10.1.0.0/16    eth1\n0.0.0.0/0      eth2\n\n10.1.7.7   matches all three, so eth1 (/16 is the longest)\n10.9.9.9   matches /8 and /0,  so eth0\n8.8.8.8    matches only /0,    so eth2" },
        { kind: "example", text: "It is like a sorting office with one sack for France and another for Paris. A letter to Paris could go into either, so it goes into the more exact one." },
        { kind: "paragraph", text: "Don't mix up two words that sound alike. Forwarding is looking up one packet in the table and sending it on. It happens for every packet, so it has to be very fast. Routing is how the table gets filled in, and it runs in the background." },
      ],
      ideas: [
        { idea: "longest prefix match", questions: [
          {
            ask: "A router has this table. Where does it send a packet for 10.1.2.9?\n```\n10.0.0.0/8     eth0\n10.1.0.0/16    eth1\n10.1.2.0/29    eth2\n0.0.0.0/0      eth3\n```",
            right: "eth1", wrong: ["eth0", "eth2", "eth3"],
            why: "The /29 only covers 10.1.2.0 to 10.1.2.7, so it doesn't match. Of the three that do match, the /16 is the longest.",
          },
          {
            ask: "A router has the table below. Say where it sends a packet for 192.0.2.130. Explain which entries match and how it chooses between them.\n```\n192.0.2.0/24      eth0\n192.0.2.128/26    eth1\n192.0.2.192/26    eth2\n0.0.0.0/0         eth3\n```",
            points: [["The packet goes out of eth1", 1, /\beth1\b/i], ["The /24, 192.0.2.128/26 and the default route all match (192.0.2.192/26 doesn't)", 1, /\/24[^]*(default|\/0|0\.0\.0\.0)|(default|\/0)[^]*\/24|\b(three|3)\b[^.]{0,30}match|match\w*[^.]{0,30}\b(three|3)\b/i], ["The longest matching prefix wins, because it is the most specific", 1]],
            model: "192.0.2.128/26 covers .128 to .191, so it matches. The /24 and the default route match as well, but 192.0.2.192/26 starts too high. The router uses the longest prefix that matches, because it is the most specific. That is the /26, so the packet goes out of eth1.",
            weak: "It goes to eth1.",
            good: "eth1. /24, 128/26 and the default route all match, but the router picks the longest prefix as it's the most specific one.",
          },
        ] },
      ],
    },
    {
      name: "Routing", summary: "How routers find the cheapest paths, with a full map or by asking their neighbours.",
      cards: [
        ["What does every router know in a link-state protocol such as OSPF?", "The whole map: all the routers and the cost of every link between them."],
        ["Which node does Dijkstra's algorithm finish next?", "The unfinished one with the smallest distance from the start."],
        ["Why does Dijkstra's algorithm need link costs that aren't negative?", "It never changes a finished node, so it would miss a cheaper path that is found later."],
      ],
      notes: [
        { kind: "paragraph", text: "In link-state routing, every router tells all the others what its own links cost. They all end up with the same map, and each works out its own cheapest paths with Dijkstra's algorithm. OSPF works like this." },
        { kind: "code", text: "dist[start] = 0, every other dist = ∞\nwhile some node is unfinished:\n    u = the unfinished node with the smallest dist\n    finish u\n    for each neighbour v of u:\n        if dist[u] + cost(u, v) < dist[v]:\n            dist[v] = dist[u] + cost(u, v)\n            previous[v] = u" },
        { kind: "example", text: "The links are A–B (1), A–C (4) and B–C (2), and we start at A. At first B = 1 and C = 4. B is the smallest, so finish B. Through B, C costs 1 + 2 = 3, which is less than 4, so C becomes 3 with B before it." },
        { kind: "paragraph", text: "In distance-vector routing, a router has no map. It tells only its neighbours how far it is from every destination. Each neighbour adds the cost of the link between them and keeps the best offer it has heard. RIP works like this." },
        { kind: "paragraph", text: "Its weak point is bad news. When a link fails, two routers can each believe that the other still has a way through, and the distance goes up a little with every message they swap. This is counting to infinity. RIP gives up at 16, which it counts as unreachable." },
        { kind: "added", text: "Large OSPF networks can be divided into areas. The map of an area can't be seen from outside it, which cuts down the routing traffic a lot.", sourceTitle: "RFC 2328: OSPF version 2", sourceUrl: "https://www.rfc-editor.org/rfc/rfc2328" },
      ],
      ideas: [
        { idea: "running Dijkstra's algorithm", questions: [
          {
            ask: "Use Dijkstra's algorithm on this network, starting at A. Give the order in which the routers are finished, the cheapest path from A to F, and its cost.", figure: sixRouters,
            points: [["They are finished in the order A, B, C, D, E, F", 2, /A[\W\d]{0,8}B[\W\d]{0,8}C[\W\d]{0,8}D[\W\d]{0,8}E[\W\d]{0,8}F/i], ["The cheapest path is A–B–C–D–F", 2, /A[\W\d]{0,8}B[\W\d]{0,8}C[\W\d]{0,8}D[\W\d]{0,8}F/i], ["It costs 9", 1]],
            model: "The distances from A are B = 2, C = 4 (through B), D = 7 (through C), E = 8 (through C) and F = 9 (through D). So the routers are finished in the order A, B, C, D, E, F. The cheapest path to F is A–B–C–D–F, with cost 2 + 2 + 3 + 2 = 9.",
            weak: "The order is A, B, C, D, E, F. The path is A, B, D, F and the cost is 10.",
            good: "Finished in the order A B C D E F. The path is A→B→C→D→F with a cost of 9.",
          },
          {
            ask: "The link between C and D fails. What does the cheapest path from A to F cost now?", figure: sixRouters,
            right: "10", wrong: ["9", "11", "12"],
            why: "The old path used C–D. Now A–B–D–F costs 2 + 6 + 2 = 10, and A–B–C–E–F costs 2 + 2 + 4 + 3 = 11.",
          },
        ] },
        { idea: "link-state compared with distance-vector", questions: [
          {
            ask: "In a distance-vector protocol such as RIP, what does a router send out, and who gets it?",
            right: "Its distances to every destination, to its neighbours only",
            wrong: ["The cost of its own links, to every router", "A map of the whole network, to its neighbours only", "Its distances to every destination, to every router"],
            why: "A distance-vector router knows only what its neighbours tell it. Sending the cost of your own links to everyone is link-state routing.",
          },
          {
            ask: "Compare link-state and distance-vector routing. For each one, say what a router shares and who with. Then say which of them can count to infinity after a link fails, and why.",
            points: [["Link-state: each router shares the cost of its own links with every router", 1, /(link[- ]?state|\bls\b)[^.]{0,120}(all|every|each|flood)/i], ["So every router has the whole map and works out the paths itself", 1], ["Distance-vector: each router shares its distances with its neighbours only", 1, /(distance|vector|\brip\b|\bdv\b)[^.]{0,120}neighbou?r/i], ["Distance-vector can count to infinity", 1, /(distance|vector|\brip\b|\bdv\b)[^]{0,60}infinity|infinity[^]{0,60}(distance|vector|\brip\b|\bdv\b)/i], ["A router can't tell that its neighbour's route leads back through itself", 1]],
            model: "In link-state routing, each router sends the cost of its own links to every other router. They all get the whole map and work out the paths themselves. In distance-vector routing, a router sends its distances to every destination, but only to its neighbours. Distance-vector can count to infinity: after a failure, a router may believe a neighbour's old route without knowing that it leads back through itself, so the two raise their distances step by step.",
            weak: "Link-state routers tell everyone about their links so they all have the map. Distance-vector only talks to neighbours.",
            good: "Link state: every router sends its own link costs to all routers, so each one has the full map. Distance vector: you send your distances to your neighbours only. Distance vector has the count to infinity problem because a router doesn't know that the neighbour's route goes back through itself.",
          },
        ] },
      ],
    },
  ],
  related: [
    { text: "IPv6 addresses have 128 bits and are written in hexadecimal, such as 2001:db8::1. Prefixes work in the same way.", sourceTitle: "RFC 4291: IPv6 addressing", sourceUrl: "https://www.rfc-editor.org/rfc/rfc4291" },
    { text: "NAT lets a whole home network share one public address, by rewriting addresses and port numbers at the router.", sourceTitle: "RFC 3022: Traditional IP network address translator", sourceUrl: "https://www.rfc-editor.org/rfc/rfc3022" },
    { text: "Between organisations, routers use BGP. It shares the whole path and not only a distance, so a network can spot itself in a path and reject the loop.", sourceTitle: "RFC 4271: Border Gateway Protocol 4", sourceUrl: "https://www.rfc-editor.org/rfc/rfc4271" },
  ],
};
