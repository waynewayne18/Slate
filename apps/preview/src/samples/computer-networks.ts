import type { Sample } from "../sample.ts";

export const computerNetworks: Sample = {
  name: "Computer networks",
  sources: [{ name: "Week 3 transport layer.pdf", text: "TCP sets up a connection with a three-way handshake. UDP sends datagrams without one." }],
  categories: [
    {
      name: "Transport layer",
      concepts: [
        {
          name: "TCP handshake", summary: "How TCP sets up a connection before sending data.",
          cards: [["What are the three messages of a TCP handshake, in order?", "SYN, SYN-ACK, ACK"], ["What does each side learn from the handshake?", "The other side's starting sequence number, and that it can both send and receive"]],
          ideas: [
            { idea: "order of the handshake messages", questions: [
              { ask: "Which message does a server send in reply to a client's SYN?", options: ["SYN-ACK", "ACK", "FIN", "RST"], right: 0, answer: "The server acknowledges the client's SYN and sends its own SYN in one message." },
              { ask: "Describe the three-way handshake that TCP uses to open a connection.", marks: [["The client sends a SYN with its starting sequence number", 1], ["The server replies with a SYN-ACK", 1], ["The client sends an ACK, and data can flow", 1]], answer: "The client sends a SYN carrying its initial sequence number. The server answers with a SYN-ACK. The client finishes with an ACK, after which both sides can send data." },
            ] },
          ],
        },
        {
          name: "UDP", summary: "Sending datagrams with no connection and no guarantee of delivery.",
          cards: [["What does UDP leave out compared with TCP?", "Connection setup, ordering, retransmission and congestion control"]],
          ideas: [
            { idea: "when UDP is the better choice", questions: [
              { ask: "Which of these is the best fit for UDP?", options: ["Downloading a program", "A live voice call", "Sending an email", "Copying a database"], right: 1, answer: "A late packet is useless in a live call, so waiting for a retransmission would only add delay." },
              { ask: "Explain why a live video call usually uses UDP rather than TCP.", marks: [["Retransmitting lost packets would arrive too late to be useful", 2], ["Losing a little data only lowers the quality for a moment", 1]], answer: "TCP would hold back newer packets while it resends lost ones. In a live call those would arrive too late, and losing a packet only causes a brief glitch." },
            ] },
          ],
        },
      ],
      notes: [
        { kind: "paragraph", text: "The transport layer carries data between two programs, not just two computers. Port numbers tell the receiving computer which program each piece of data is for." },
        { kind: "bullets", items: ["TCP is a reliable stream: bytes arrive once and in order.", "UDP sends separate messages called datagrams, with no guarantees."] },
        { kind: "example", text: "Loading a web page over HTTP/1.1 uses TCP to port 80 or 443." },
        { kind: "code", text: "Client                Server\n  | ---- SYN x -------> |\n  | <--- SYN y, ACK --- |\n  | ---- ACK ---------> |" },
        { kind: "added", text: "HTTP/3 runs over QUIC, which is built on UDP and adds its own reliability.", sourceTitle: "RFC 9114", sourceUrl: "https://www.rfc-editor.org/rfc/rfc9114" },
      ],
      related: [{ text: "SCTP is a third transport protocol, used mostly inside telephone networks.", sourceTitle: "RFC 9260", sourceUrl: "https://www.rfc-editor.org/rfc/rfc9260" }],
    },
  ],
};
