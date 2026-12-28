import type { SampleCategory } from "../../sample.ts";
import { congestionWindow, growth, handshake } from "./figures.ts";

export const transport: SampleCategory = {
  name: "Transport layer",
  source: "Week 3 transport layer.pdf",
  intro: [
    { kind: "paragraph", text: "The network layer gets a packet to the right computer. The transport layer gets what is inside it to the right program. It does this with port numbers: a web server listens on port 443, while your browser picks a spare port, such as 51834, for its own end. The two addresses and the two ports together name one connection." },
  ],
  concepts: [
    {
      name: "TCP connections", summary: "How TCP opens and closes a connection, and what the two sides agree on first.",
      cards: [
        ["What are the three messages of a TCP handshake, in order?", "SYN, SYN-ACK, ACK"],
        ["A client's SYN has sequence number 1000. Which acknowledgement number does the server send back, and why?", "1001. The SYN uses up one sequence number, and an acknowledgement names the next one expected."],
        ["What does a FIN close?", "One direction of the connection. The other side can go on sending until it sends a FIN of its own."],
      ],
      notes: [
        { kind: "paragraph", text: "TCP gives two programs a reliable stream of bytes in each direction: what one side writes, the other side reads, once and in order. Before any data moves, they open a connection with a three-way handshake." },
        { kind: "code", text: "Client                                     Server\n  | ---- SYN, seq = 1000 ------------------> |\n  | <--- SYN + ACK, seq = 5000, ack = 1001 - |\n  | ---- ACK, seq = 1001, ack = 5001 ------> |" },
        { kind: "paragraph", text: "Each side chooses its own starting number, and the other side confirms it. A SYN uses up one number, which is why the acknowledgement is always one higher. After the third message, both sides know where the other's numbering starts and that messages get through in both directions." },
        { kind: "example", text: "Why not two messages? Suppose an old SYN, held up somewhere in the network, reaches the server long after the client has gone. The server answers as usual. The client sees a reply that it didn't ask for and sends a reset (RST), so nothing is opened. If two messages were enough, the server would already have a connection that nobody wants." },
        { kind: "paragraph", text: "Each direction is closed separately. A FIN means “I have nothing more to send”. The other side acknowledges it, and can go on sending until it sends a FIN of its own." },
        { kind: "added", text: "A server has to remember every handshake that is half done. In a SYN flood, an attacker sends many SYNs and never finishes the handshakes. The server's list of half-open connections fills up, and real clients are turned away.", sourceTitle: "RFC 4987: TCP SYN flooding attacks", sourceUrl: "https://www.rfc-editor.org/rfc/rfc4987" },
      ],
      ideas: [
        { idea: "what each handshake message carries", questions: [
          {
            ask: "A client sends a SYN with sequence number 1000. Which segment does the server send to accept the connection?",
            right: "SYN and ACK set, acknowledgement number 1001",
            wrong: ["Only ACK set, acknowledgement number 1001", "SYN and ACK set, acknowledgement number 1000", "Only SYN set, sequence number 1001"],
            why: "The SYN uses up one sequence number, so the server acknowledges 1001, the next one it expects. It sends its own SYN in the same segment, because its direction needs a starting number too.",
          },
          {
            ask: "The diagram shows a client opening a TCP connection, with the second message left out. State which flags that message sets, its sequence number and its acknowledgement number.", figure: handshake,
            points: [["The SYN and ACK flags are both set (a SYN-ACK)", 1], ["Its sequence number is 9100, one less than the client goes on to acknowledge", 1], ["Its acknowledgement number is 4201, one more than the client's sequence number", 1]],
            model: "It is a SYN-ACK, so the SYN and ACK flags are both set. The client goes on to acknowledge 9101, so the server's sequence number was 9100. It acknowledges the client's SYN with 4200 + 1 = 4201.",
            weak: "It's a SYN-ACK coming back from the server, and it acknowledges 4200.",
            good: "SYN and ACK are both on. seq = 9100 because the client acks 9101, and ack = 4201.",
          },
        ] },
        { idea: "why a handshake needs three messages", questions: [
          {
            ask: "After the server's SYN-ACK, a TCP connection still isn't open. Explain why a third message is needed. Say what the server doesn't know yet, and what an old SYN that arrives late could do otherwise.",
            points: [["The server doesn't know whether its SYN-ACK reached the client until it gets a reply", 1], ["With only two messages, a late SYN would open a connection that the client no longer wants", 1], ["The client can refuse such a SYN-ACK with a reset (RST) instead of an ACK", 1, /\b(rst|resets?)\b/i]],
            model: "Until the client answers, the server can't know that its SYN-ACK, and the sequence number in it, have arrived. If two messages were enough, an old SYN that turned up late would open a connection that the client no longer wants. Because the server waits for a third message, the client can answer such a SYN-ACK with a reset, and nothing is opened.",
            weak: "The server has to wait for a reply so it knows that the client got its SYN-ACK.",
            good: "The server can't tell if the client received its SYN-ACK until it hears back. A SYN that was delayed for ages could also open a connection nobody wants, but with the third step the client just sends RST and it's dropped.",
          },
          {
            ask: "A server answers an old SYN that was held up in the network. The client is no longer trying to connect. What stops the connection from opening?",
            right: "The client answers the unexpected SYN-ACK with a reset (RST)",
            wrong: ["The server recognises the SYN as a repeat and ignores it", "The network drops any SYN that is more than a second old", "Nothing: it opens, and the server closes it when a timer runs out"],
            why: "The server can't tell an old SYN from a new one, so it replies as usual. The client sees an acknowledgement for something it isn't doing and sends a reset, so the third message of the handshake never comes.",
          },
        ] },
      ],
      spare: [
        { idea: "closing each direction separately", questions: [
          {
            ask: "A client has sent a FIN and had it acknowledged. What can still happen on this connection?",
            right: "The server can go on sending data, and the client acknowledges it",
            wrong: ["The client can send more data, as long as the server hasn't sent a FIN", "Nothing, because one FIN closes both directions", "The client can open it again by sending a SYN on it"],
            why: "A FIN closes only the direction it was sent in. The client has promised to send no more data, but the server hasn't.",
          },
          {
            ask: "Explain why closing a TCP connection usually takes a FIN from each side, and why it can take four segments in all.",
            points: [["A FIN closes only one direction, because its sender has no more data to send", 1], ["The other side may still have data to send, so it sends its own FIN later", 1], ["Each FIN is acknowledged, which makes two FINs and two ACKs", 1]],
            model: "A FIN says that its sender has no more data, so it closes only that direction. The other side may still be sending, and it sends its own FIN when it has finished. Each FIN is acknowledged, so there are two FINs and two ACKs.",
            weak: "Both sides send a FIN because each one has to say that it's done sending.",
            good: "A FIN only shuts one direction. The other end might have more data to send so it sends its own FIN afterwards. Both FINs need an ACK, so 2 + 2 = 4.",
          },
        ] },
      ],
    },
    {
      name: "Reliable delivery", summary: "How sequence numbers, acknowledgements and timers turn a lossy network into a reliable stream.",
      cards: [
        ["What does a TCP acknowledgement number tell the sender?", "The next byte that the receiver is waiting for. Everything before it has arrived."],
        ["Which two signs make a TCP sender resend a segment?", "Its retransmission timer runs out, or it gets three duplicate acknowledgements."],
        ["What is the most that TCP can send per second with a window W and a round-trip time RTT?", "W / RTT. One window can be on its way at a time.\n```\n64,000 bytes, 100 ms\n64,000 × 8 / 0.1 = 5.12 Mbit/s\n```"],
      ],
      notes: [
        { kind: "paragraph", text: "The network can lose, delay, repeat or reorder packets. TCP repairs all of this with three tools. Every byte has a sequence number. The receiver acknowledges what has arrived. The sender keeps a copy of everything that isn't acknowledged yet, so it can send it again." },
        { kind: "bullets", items: [
          "The acknowledgement number is the next byte that the receiver is waiting for. `ack = 3000` means that everything up to byte 2999 is there.",
          "When a later segment arrives first, the receiver repeats its last acknowledgement. This is a duplicate ACK.",
          "Three duplicates mean that a segment is probably lost, so the sender resends it at once. This is called fast retransmit.",
          "If no acknowledgement comes at all, a timer runs out and the sender resends.",
        ] },
        { kind: "example", text: "Three segments hold bytes 0 to 999, 1000 to 1999 and 2000 to 2999, and the middle one is lost. The receiver answers 1000, and then 1000 again. When the missing segment arrives, it answers 3000, because it had kept the third one." },
        { kind: "paragraph", text: "Stopping after each segment to wait for its acknowledgement would leave the link empty most of the time. So TCP keeps a window of unacknowledged data on its way. One window can be sent per round trip, which gives a simple limit:" },
        { kind: "code", text: "most it can send = window / round-trip time\n\nwindow = 64,000 bytes, round trip = 100 ms\n64,000 × 8 bits / 0.1 s = 5,120,000 bit/s = 5.12 Mbit/s" },
        { kind: "paragraph", text: "Turned around, this tells you how large a window a link needs: its bandwidth times the round-trip time. This is the bandwidth-delay product. It is how much data fits inside the link." },
        { kind: "added", text: "The window field in the TCP header has 16 bits, so on its own it can't offer more than 64 KiB. The window scale option multiplies it, so that a fast link over a long distance can be filled.", sourceTitle: "RFC 7323: TCP extensions for high performance", sourceUrl: "https://www.rfc-editor.org/rfc/rfc7323" },
      ],
      ideas: [
        { idea: "cumulative acknowledgements", questions: [
          {
            ask: "A receiver has every byte up to 2,999. Next, it gets a segment with bytes 4,000 to 4,999. Which acknowledgement number does it send?",
            right: "3,000", wrong: ["5,000", "4,000", "2,999"],
            why: "An acknowledgement names the next byte that is missing. Bytes 3,000 to 3,999 haven't arrived, so the receiver says 3,000 again. The sender sees this as a duplicate acknowledgement.",
          },
          {
            ask: "A sender transmits five segments of 1,000 bytes each, starting at byte 2,000. Only the second is lost. The receiver acknowledges every segment it gets. Give the acknowledgement numbers it sends, and explain how the sender learns of the loss before its timer runs out.",
            points: [["The receiver acknowledges 3,000 after the first segment", 1, /\b3[, ]?000\b/], ["It repeats 3,000 for every later segment, because that byte is still missing", 1, /3[, ]?000\b[^]{0,60}(again|repeat|keep|still|3[, ]?000)|(repeat|keep|again|same|dup)\w*[^.]{0,60}3[, ]?000/i], ["Three duplicate acknowledgements tell the sender that the segment was lost", 1, /\b(three|3)\b[^.]{0,20}(dup|same|repeat|identical)|(dup|repeat)\w*[^.]{0,20}\b(three|3)\b/i], ["The sender resends the missing segment at once (fast retransmit)", 1]],
            model: "The first segment holds bytes 2,000 to 2,999, so the receiver acknowledges 3,000. The third, fourth and fifth segments arrive while byte 3,000 is still missing, so it repeats 3,000 three times. Three duplicate acknowledgements are a sign of loss, so the sender resends the segment that starts at 3,000 without waiting for the timer. This is fast retransmit.",
            weak: "It sends ACK 3000 and keeps repeating 3000 because it is still waiting for that byte.",
            good: "3000, 3000, 3000, 3000. The receiver keeps repeating it because the second one is missing. After three duplicate ACKs the sender knows the packet was dropped and retransmits it straight away.",
          },
        ] },
        { idea: "window size and throughput", questions: [
          {
            ask: "A sender's window is 64,000 bytes and the round trip takes 100 ms. What is the most it can send per second, however fast the link is?",
            right: "5.12 Mbit/s", wrong: ["640 kbit/s", "10.24 Mbit/s", "512 kbit/s"],
            why: "One window can be sent per round trip: 64,000 × 8 bits / 0.1 s = 5,120,000 bit/s. 640 kbit/s is what you get if you forget to turn bytes into bits.",
          },
          {
            ask: "A sender has a window of 125,000 bytes on a 100 Mbit/s link, and the round trip takes 80 ms. Show that the window, not the link, limits the transfer. Then work out the window that would fill the link.",
            points: [["At most one window can be sent per round trip, so divide the window by the round-trip time", 1, /window\s*(\/|÷)|(\/|÷)\s*(0?\.08|80|rtt)|(one|1|a) window (per|each|every)/i], ["That gives 12.5 Mbit/s, which is below 100 Mbit/s", 1, /\b12\.5\b/], ["The window needed is the link's bandwidth multiplied by the round-trip time", 1, /[×*x]\s*(0?\.08|80 ?ms|rtt)|bandwidth.{0,3}delay/i], ["That is 1,000,000 bytes (8 Mbit)", 1, /\b1 ?(mb|mbyte|megabyte|million bytes)\b|\b8 ?(mbit|megabit|million bits)/i]],
            model: "One window can be sent per round trip: 125,000 × 8 bits / 0.08 s = 12.5 Mbit/s. That is well below 100 Mbit/s, so the window is the limit. To fill the link, the window must be the bandwidth times the round-trip time: 100 Mbit/s × 0.08 s = 8 Mbit, or 1,000,000 bytes.",
            weak: "It can send one window each round trip, 125000 / 0.08 = 1.56 Mbit/s, so the window is the limit.",
            good: "125000 × 8 / 0.08 = 12.5 Mbit/s, much less than 100, so the window is the bottleneck. To fill it you need 100 Mbit/s × 0.08 s = 8 Mbit = 1 MB.",
          },
        ] },
      ],
    },
    {
      name: "Congestion control", summary: "How TCP finds a fair sending rate without being told what the network can carry.",
      cards: [
        ["What is the difference between flow control and congestion control?", "Flow control protects the receiver's buffer. Congestion control protects the network between the two ends."],
        ["How does the congestion window grow in slow start?", "It doubles every round trip."],
        ["What does AIMD stand for, and what does it do?", "Additive increase, multiplicative decrease. The window grows by about one segment per round trip and is halved after a loss."],
        ["What does TCP Reno do after a timeout?", "It sets the threshold to half of what was on its way, puts the window back to 1 segment and begins slow start again."],
      ],
      notes: [
        { kind: "key", text: "When routers get too busy they drop packets, and nobody tells the sender. So TCP finds a fair speed by itself: it speeds up little by little and slows down when something gets lost." },
        { kind: "paragraph", text: "Say a sender may have one segment on its way. An acknowledgement comes back, so it tries two, then four, then eight. This limit is the congestion window. The receiver has a limit of its own, and the amount on its way is never more than the smaller of the two." },
        { kind: "steps", items: [
          "Slow start: the window begins at one segment and doubles every round trip, because the sender doesn't know yet how much fits.",
          "Congestion avoidance: from a threshold called ssthresh it grows by one segment per round trip, because it may be close to the limit.",
          "After a loss the threshold becomes half of what was on its way, and the window gets smaller too. How much smaller depends on how the sender noticed.",
        ] },
        { kind: "table", rows: [["What the sender notices", "What it says about the network", "What TCP Reno does"], ["Three duplicate ACKs", "One packet is lost but others still get through", "Halves the window and carries on"], ["A timeout", "Nothing is getting through", "Goes back to one segment and slow start"]] },
        { kind: "figure", svg: growth.svg, alt: growth.alt },
        { kind: "example", text: "The threshold is 8 and there are three duplicate ACKs after round 7. The window goes 1, 2, 4, 8 while it doubles, then 9, 10, 11. Half of 11 is 5 in whole segments, so round 8 has a window of 5 and round 9 has 6." },
        { kind: "mistake", text: "\u201cSlow start is slow.\u201d It starts small, but doubling is the fastest that the window ever grows. The slow part is congestion avoidance, which adds one segment per round trip." },
        { kind: "paragraph", text: "Growing by adding and shrinking by halving is called AIMD: additive increase, multiplicative decrease. When several connections share a link, it moves them towards equal shares, because a loss takes more away from the ones that had more." },
        { kind: "added", text: "TCP Reno is the version to learn from, but it isn't what your computer uses. Linux, Windows and Apple systems now default to CUBIC, which grows the window along a cubic curve and suits fast links over long distances better.", sourceTitle: "RFC 9438: CUBIC for fast and long-distance networks", sourceUrl: "https://www.rfc-editor.org/rfc/rfc9438" },
      ],
      ideas: [
        { idea: "how the congestion window changes", questions: [
          {
            ask: "A TCP Reno sender begins in slow start with a window of 1 segment and a threshold of 8. Nothing is lost. How big is its window after five round trips?",
            right: "10 segments", wrong: ["32 segments", "6 segments", "8 segments"],
            why: "The window doubles until it reaches the threshold, so it is 2, 4 and then 8 after three round trips. From there it grows by one per round trip: 9, then 10.",
          },
          {
            ask: "The graph shows the congestion window of a TCP Reno sender. Name the phase in rounds 1 to 5. Then say what the sender noticed after round 9 and after round 14, and give the threshold (ssthresh) that it set each time.", figure: congestionWindow,
            points: [["Rounds 1 to 5 are slow start", 1], ["After round 9: three duplicate acknowledgements, because the window is only halved", 1, /\bdup/i], ["The threshold becomes 10", 1], ["After round 14: a timeout, because the window falls back to one segment", 1, /time[- ]?(out|d out|r)|expired?/i], ["The threshold becomes 7", 1]],
            model: "The window doubles in rounds 1 to 5, so this is slow start. After round 9 it is halved from 20 to 10. This is what Reno does after three duplicate acknowledgements, and it sets the threshold to 10. After round 14 it falls from 14 to 1, which only a timeout does, and the threshold becomes 7, half of 14.",
            weak: "Rounds 1 to 5 are slow start. A packet was lost after round 9, and after round 14 there was a timeout.",
            good: "1-5 is slow start as it doubles. After 9 it got 3 duplicate ACKs because it only halves, so ssthresh = 10. After 14 its timer ran out since it goes right back to one, so ssthresh = 7.",
          },
        ] },
        { idea: "flow control compared with congestion control", questions: [
          {
            ask: "A sender's receive window is 40 segments and its congestion window is 12 segments. How many unacknowledged segments can it have on their way?",
            right: "12", wrong: ["40", "52", "28"],
            why: "The sender must respect both limits, so the smaller one decides. Here the network, not the receiver, is holding it back.",
          },
          {
            ask: "Compare flow control and congestion control in TCP. For each one, say what it protects and how the sender learns its limit.",
            points: [["Flow control protects the receiver's buffer from overflowing", 1, /flow control[^.]{0,100}(receiver|buffer|other (end|side)|recipient)/i], ["The receiver advertises its free space in the window field of its segments", 1, /(receiver|it|other (end|side))\b[^.]{0,60}(tell|say|send|advertis|announc|report|includ|put)\w*[^.]{0,60}(window|space|room|free|how much)|window (size|field)[^.]{0,40}(ack|segment|header|packet)/i], ["Congestion control protects the network: the routers and links in between", 1, /congestion control[^.]{0,100}(network|router|link|path|traffic)/i], ["The sender has to work out this limit itself, from signs such as lost packets", 1, /(work|figure|guess|estimat|infer|detect|notic|learn|judg|find|watch|look)\w*[^.]{0,60}(loss|lost|losing|drop|delay|time|dup)|(loss|lost|drop|time-?out|dup)\w*[^.]{0,60}(sign|slow|reduc|lower|shrink|halv|back)|(slow|reduc|lower|shrink|halv|back)\w*[^.]{0,60}(loss|lost|losing|drop|time-?out|dup)/i]],
            model: "Flow control stops the sender from overflowing the receiver's buffer. The receiver says how much room it has in the window field of every segment it sends. Congestion control stops senders from overloading the routers and links between them. Nobody tells the sender that limit, so it raises its congestion window step by step and lowers it when packets are lost.",
            weak: "Flow control stops the receiver's buffer from overflowing, and congestion control is about how busy the network is.",
            good: "Flow control is so the receiver's buffer doesn't fill up, and the receiver tells you how much space is left in the window field. Congestion control is for the network, so routers aren't overloaded, and the sender has to guess from dropped packets.",
          },
        ] },
      ],
    },
    {
      name: "UDP", summary: "Sending separate messages with no connection, no ordering and no retransmission.",
      cards: [
        ["What does UDP leave out compared with TCP?", "Connections, ordering, retransmission, flow control and congestion control."],
        ["What is in a UDP header?", "Four fields of 16 bits, 8 bytes in all:\n```\n0              16             31\n+--------------+--------------+\n| source port  | dest. port   |\n+--------------+--------------+\n| length       | checksum     |\n+--------------+--------------+\n```"],
      ],
      notes: [
        { kind: "paragraph", text: "UDP adds very little to IP: two port numbers, a length and a checksum. There is no connection. A program sends a message, called a datagram, and hopes. It may be lost, arrive twice or arrive after one that was sent later. If it does arrive, it is in one piece." },
        { kind: "paragraph", text: "That sounds worse than TCP, but sometimes it is what you want:" },
        { kind: "bullets", items: [
          "The data goes out of date quickly, as in calls, live video and online games.",
          "There is one small question and one small answer, as in a DNS lookup. A handshake would take longer than the lookup.",
          "The program wants to decide for itself what to resend.",
        ] },
        { kind: "example", text: "In a voice call, a packet might hold 20 ms of sound. If one is lost, the app hides the gap and you hardly notice. TCP would hold back everything after it until the lost piece had been sent again, and you would hear a pause." },
        { kind: "added", text: "HTTP/3 doesn't use TCP. It runs over QUIC, which is built on UDP and does its own retransmission, so a lost packet only holds up the streams that had data in it.", sourceTitle: "RFC 9114: HTTP/3", sourceUrl: "https://www.rfc-editor.org/rfc/rfc9114" },
      ],
      ideas: [
        { idea: "when UDP is the better choice", questions: [
          {
            ask: "Which of these is the best fit for UDP?",
            right: "A live voice call", wrong: ["Downloading a program", "Sending an email", "Copying a database backup"],
            why: "A late packet is useless in a live call, so waiting for a retransmission would only add delay. The other three need every byte.",
          },
          {
            ask: "Explain why a live video call usually runs over UDP and not TCP. Say what TCP would do after a loss, and why that is worse here than losing the data.",
            points: [["TCP holds back everything that follows until it has resent the lost segment", 1], ["By then the resent data is too late to be shown", 1, /\blate\b|by (the time|then)|out of date|useless|stale|moment/i], ["A lost packet only causes a brief glitch", 1]],
            model: "After a loss, TCP keeps everything that follows waiting until the lost segment has been sent again. In a live call, that data is too late to be shown by the time it comes, and the picture has frozen in the meantime. With UDP, a lost packet is only a brief glitch and the call goes on.",
            weak: "UDP is faster and it doesn't matter if you lose a packet, you just get a small glitch.",
            good: "TCP would make all the later data wait until the lost packet was sent again, but by then it's too late to show it. Losing a packet just means a short glitch, which is better than freezing.",
          },
        ] },
      ],
      spare: [
        { idea: "what a UDP receiver can count on", questions: [
          {
            ask: "A program sends three UDP datagrams to another computer. What can the receiver be sure of?",
            right: "Any datagram that it reads is complete, but some may be missing or out of order",
            wrong: ["All three arrive, but perhaps in another order", "They arrive in order, but some may be missing", "The sender is told if one of them is lost"],
            why: "UDP keeps each message in one piece and checks it with a checksum. It promises nothing about delivery or order.",
          },
          {
            ask: "A sensor sends one reading per second over UDP. The program that receives them must notice missing readings and ignore repeated ones. Explain what the sender has to add to each message, and how the receiver uses it for both.",
            points: [["Add a sequence number (or a timestamp) to every reading", 1, /\bnumber|time ?stamp|\bid\b|counter/i], ["A gap in the numbers shows that a reading is missing", 1, /gap|skip|jump|miss(es|ed|ing)?\b[^.]{0,40}number|number[^.]{0,40}\bmiss/i], ["A number that has been seen before is a duplicate, so it is ignored", 1, /\b(same|seen|already|twice|dup\w*)\b|number\w*[^.]{0,20}repeat|repeat\w*[^.]{0,20}number/i]],
            model: "The sender adds a sequence number to every reading. If the numbers skip from 7 to 9, reading 8 is missing. If number 7 arrives twice, the second one is a duplicate and the receiver ignores it.",
            weak: "Put a sequence number in each message.",
            good: "Number each reading. If there's a gap in the numbers then one is missing, and if the same number was already seen it's a duplicate so throw it away.",
          },
        ] },
      ],
    },
  ],
  related: [
    { text: "SCTP is a third transport protocol. It can carry several streams in one connection and was made to move telephone signalling over IP networks.", sourceTitle: "RFC 9260: Stream Control Transmission Protocol", sourceUrl: "https://www.rfc-editor.org/rfc/rfc9260" },
    { text: "TLS runs on top of a reliable transport such as TCP and encrypts what passes through it. HTTPS is HTTP inside TLS.", sourceTitle: "RFC 8446: TLS 1.3", sourceUrl: "https://www.rfc-editor.org/rfc/rfc8446" },
  ],
};
