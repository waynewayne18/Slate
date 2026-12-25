import type { SampleCategory } from "../../sample.ts";

export const application: SampleCategory = {
  name: "Application layer",
  source: "Week 5 DNS and HTTP.pdf",
  intro: [
    { kind: "paragraph", text: "The application layer is where the programs people use talk to each other. Two protocols do most of the work when you open a web page: DNS finds the server's address, and HTTP fetches the page." },
  ],
  concepts: [
    {
      name: "DNS", summary: "How a name such as www.example.org is turned into an IP address.",
      cards: [
        ["A resolver has an empty cache. Which servers does it ask for www.example.org, in order?", "A root server, a server for .org, and then a server for example.org."],
        ["What do A, AAAA, CNAME and MX records hold?", "A: an IPv4 address. AAAA: an IPv6 address. CNAME: another name for the same thing. MX: the mail servers for a domain."],
        ["What does the TTL of a DNS record control?", "How many seconds a resolver may keep the record in its cache."],
      ],
      notes: [
        { kind: "paragraph", text: "People use names and IP uses numbers. DNS translates between them. It is one huge directory, split over many servers so that none of them has to know everything." },
        { kind: "paragraph", text: "Names are looked up from right to left. For www.example.org, a root server knows who looks after .org, a .org server knows who looks after example.org, and that server knows the address of www. Your computer doesn't ask them all itself. It asks a resolver, usually run by its network, which does the legwork." },
        { kind: "code", text: "laptop    -> resolver              www.example.org?\nresolver  -> root server           \"Ask the .org servers.\"\nresolver  -> .org server           \"Ask the example.org servers.\"\nresolver  -> example.org server    \"It is 192.0.2.80.\"\nresolver  -> laptop                192.0.2.80, and keeps a copy" },
        { kind: "paragraph", text: "Doing this every time would be slow, so resolvers keep the answers. Each record has a TTL (time to live), which is how many seconds it may be kept. A long TTL means fewer lookups. A short one means that changes are noticed sooner." },
        { kind: "example", text: "A site with a TTL of 86,400 seconds moves to a new server. A resolver that looked it up a minute before the move goes on giving out the old address for almost a day." },
        { kind: "added", text: "The root has 13 named servers, a.root-servers.net to m.root-servers.net. Behind those names are hundreds of machines in many countries.", sourceTitle: "IANA: Root servers", sourceUrl: "https://www.iana.org/domains/root/servers" },
      ],
      ideas: [
        { idea: "the steps of a DNS lookup", questions: [
          {
            ask: "A laptop looks up www.example.org, and its resolver has nothing in its cache. Describe each step until the laptop has the address. Say which servers are asked and what each of them replies.",
            points: [["The laptop sends the question to its resolver", 1], ["The resolver asks a root server, which points it to the .org servers", 1], ["A .org server points it to the servers for example.org", 1, /\.?org\b.{0,60}(point|refer|send|tell|give|repl|to the|→|->).{0,40}example\.org/is], ["The example.org server replies with the address of www.example.org", 1, /(example\.org('s)?|authoritative|\bits|own|that|those)\b[^.]{0,60}(repl|return|give|answer|has|know|send)\w*[^.]{0,30}(address|\bip\b)|authoritative[^.]{0,60}(address|\bip\b)/i], ["The resolver passes the address to the laptop and keeps a copy in its cache", 1]],
            model: "The laptop asks its resolver. The resolver asks a root server, which refers it to the servers for .org. It asks one of those, which refers it to the servers for example.org. It asks one of those, which replies with the address of www.example.org. The resolver passes the address back to the laptop and keeps a copy in its cache until the TTL runs out.",
            weak: "The laptop asks the resolver, and the resolver asks the root server, which tells it where the .org servers are.",
            good: "Laptop asks its resolver. The resolver asks the root, which sends it to the .org servers. The .org server tells it to ask example.org's own name server, and that server gives the IP address. The resolver caches it and returns it to the laptop.",
          },
          {
            ask: "A root DNS server is asked for the address of mail.example.org. What does it reply?",
            right: "Which servers look after .org", wrong: ["The address of mail.example.org", "Which servers look after example.org", "Nothing yet: it asks the other servers and waits for the answer"],
            why: "The root only knows who looks after each top-level domain, so it points the resolver one step further. It doesn't do the rest of the lookup itself.",
          },
        ] },
        { idea: "caching and TTL", questions: [
          {
            ask: "A website moves to a new IP address. Its old DNS record had a TTL of 86,400 seconds. What should its owner expect?",
            right: "Some visitors go to the old address for up to a day", wrong: ["Everyone gets the new address straight away", "Nobody can find the site for a day", "Visitors get the new address once they clear their browser history"],
            why: "86,400 seconds is 24 hours. A resolver that fetched the old record just before the move may keep it that long.",
          },
          {
            ask: "A team will move its website to a new server on Friday. Its DNS record has a TTL of 24 hours. Explain what the team should do to the TTL, and when, so that very few visitors reach the old server after the move.",
            points: [["Lower the TTL to a few minutes", 1], ["Do it at least 24 hours before the move, so that every cached copy with the long TTL has run out", 1, /before|in advance|ahead|earlier|prior|by (wednesday|thursday)|on (wednesday|thursday)/i], ["Resolvers then ask again soon after the move and get the new address", 1, /(ask|check|look|fetch|refresh|pick|get|see|quick|soon|only)\w*[^.]{0,80}(new|old|minute|second)/i]],
            model: "The team should lower the TTL to a few minutes, and do it at least 24 hours before the move. By Friday, every copy that was cached with the old TTL has run out. After the move, resolvers keep the old address for only a few minutes before they ask again and get the new one.",
            weak: "They should make the TTL shorter.",
            good: "Reduce the TTL to something like 5 minutes, and do it on Wednesday or earlier, more than 24 hours before, so the old cached copies have expired. Then resolvers will ask again quickly and pick up the new address.",
          },
        ] },
      ],
    },
    {
      name: "HTTP", summary: "How browsers ask for pages, and how sites remember you although each request stands alone.",
      cards: [
        ["What does it mean that HTTP is stateless?", "Each request stands alone. The server needn't remember anything from earlier ones."],
        ["What do the status codes 200, 304, 404 and 503 mean?", "200: it worked. 304: not modified, so use your own copy. 404: not found. 503: the server can't answer at the moment."],
        ["What does an HTTP/1.1 request look like?", "```\nGET /notes/week3.html HTTP/1.1\nHost: www.example.org\nAccept: text/html\n```\nMethod, path and version, then the headers, then an empty line. A body can follow."],
      ],
      notes: [
        { kind: "paragraph", text: "HTTP is a conversation of requests and responses. The client sends a method and a path, such as GET /index.html. The server answers with a status code and usually some content. Both can add headers, which are lines with extra information." },
        { kind: "code", text: "GET /notes/week3.html HTTP/1.1\nHost: www.example.org\n\nHTTP/1.1 200 OK\nContent-Type: text/html\nSet-Cookie: session=7f3a9c\n\n<!doctype html> ..." },
        { kind: "bullets", items: ["2xx: it worked.", "3xx: look somewhere else, or use the copy you have.", "4xx: something is wrong with the request.", "5xx: something went wrong on the server."] },
        { kind: "paragraph", text: "HTTP is stateless: the server treats every request on its own. That keeps servers simple, but it means that a site can't tell that two requests come from the same person. Cookies solve this. The server sends an identifier in a Set-Cookie header, and the browser returns it in a Cookie header with every later request to that site." },
        { kind: "example", text: "You put a book in a shop's basket. The shop stores the basket under the identifier 7f3a9c. On the next page your browser sends Cookie: session=7f3a9c, the shop looks it up, and the book is still there." },
        { kind: "paragraph", text: "Opening a TCP connection costs a round trip, so it is wasteful to do it for every picture on a page. HTTP/1.1 keeps the connection open and uses it again. This is called a persistent connection. It also helps because the congestion window has already grown." },
        { kind: "added", text: "Two attributes make cookies safer. HttpOnly hides a cookie from JavaScript, and Secure stops it from being sent without encryption.", sourceTitle: "MDN: Set-Cookie header", sourceUrl: "https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie" },
      ],
      ideas: [
        { idea: "keeping state with cookies", questions: [
          {
            ask: "HTTP is stateless, yet an online shop remembers what is in your basket from page to page. Say what stateless means, and explain how cookies make this possible. Name the two headers involved.",
            points: [["Stateless means that the server treats each request on its own", 1], ["The server sends an identifier in a Set-Cookie header", 1, /set-?\s?cookie/i], ["The browser returns it in a Cookie header with each later request", 1, /(browser|client).{0,60}cookie|\bcookie (header )?(back|again|with)/is], ["The server uses the identifier to look up the stored basket", 1]],
            model: "Stateless means that the server treats each request on its own and keeps nothing from earlier ones. When you first visit, the server sends an identifier in a Set-Cookie header. The browser returns it in a Cookie header with every later request to that site. The server uses it to look up the basket that it has stored for you.",
            weak: "Stateless means the server doesn't remember earlier requests. The shop uses cookies to remember you.",
            good: "Stateless = every request is separate and the server forgets you. The first response has Set-Cookie with an id, then the browser sends it back in the Cookie header every time, and the server uses that id to find your basket.",
          },
          {
            ask: "What does a session cookie usually contain?",
            right: "An identifier that the server uses to find what it has stored",
            wrong: ["Everything in the basket, along with the user's password", "The user's IP address and port number", "A copy of the last page that the user opened"],
            why: "The data stays on the server. The cookie only has to say which visitor this is, so it can be small and give little away.",
          },
        ] },
      ],
      spare: [
        { idea: "what a persistent connection saves", questions: [
          {
            ask: "A page is one HTML file and four images on the same server. A round trip takes 50 ms, and the time to send the files can be ignored. How long does it take to fetch everything, one file after another, over one persistent connection, including the TCP handshake but without TLS?",
            right: "300 ms", wrong: ["500 ms", "250 ms", "100 ms"],
            why: "One round trip for the handshake and one for each of the five files: 6 × 50 ms. With a new connection for each file, it would be 5 × 2 × 50 = 500 ms.",
          },
          {
            ask: "Explain why a page with many small images loads faster over one persistent connection than with a new TCP connection for each image. Give two reasons.",
            points: [["Every new connection costs an extra round trip for its handshake", 1, /round[- ]trip|\brtt\b|handshake/i], ["A persistent connection pays this only once", 1, /\bonce\b|(no|not|n't|without)[^.]{0,30}(again|another|repeat|every|each)|already open|(stays|kept) open/i], ["Its congestion window has already grown, so later images don't begin in slow start again", 1]],
            model: "Every new TCP connection needs a handshake, which costs a round trip before the image can even be requested. A persistent connection pays that once. Its congestion window has also grown by the time the later images are sent, so they don't each begin in slow start.",
            weak: "You don't have to do the handshake again for every image.",
            good: "Each new connection needs its own handshake, which is an extra round trip, but the persistent one only does it once. Also the congestion window is already big, so you're not back in slow start for each image.",
          },
        ] },
      ],
    },
  ],
  related: [
    { text: "HTTP/2 splits messages into frames, so that many requests can share one connection at the same time.", sourceTitle: "RFC 9113: HTTP/2", sourceUrl: "https://www.rfc-editor.org/rfc/rfc9113" },
    { text: "Ordinary DNS lookups aren't encrypted. DNS over HTTPS sends them through an encrypted connection, so others on the network can't read them.", sourceTitle: "RFC 8484: DNS queries over HTTPS", sourceUrl: "https://www.rfc-editor.org/rfc/rfc8484" },
  ],
};
