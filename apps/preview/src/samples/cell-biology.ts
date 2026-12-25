import type { Sample } from "../sample.ts";

export const cellBiology: Sample = {
  name: "Cell biology",
  diary: [
    { daysAgo: 6, time: "15:30", add: ["Inside the cell"] },
    { daysAgo: 6, time: "15:50", smart: "all" },
    { daysAgo: 5, time: "18:10", quickfire: 4 },
    { daysAgo: 2, time: "10:20", add: ["Cell division"] },
  ],
  categories: [
    {
      name: "Inside the cell",
      source: "Cells handout.docx",
      concepts: [
        {
          name: "Making and exporting proteins", summary: "The organelles that a protein passes on its way out of a cell.",
          cards: [
            ["Where is a protein made if the cell is going to export it?", "By ribosomes on the rough endoplasmic reticulum."],
            ["What does the Golgi apparatus do?", "It modifies proteins, sorts them and packs them into vesicles."],
            ["What is exocytosis?", "A vesicle fuses with the cell membrane and releases what it carries outside the cell."],
          ],
          notes: [
            { kind: "paragraph", text: "A cell that exports proteins works like a small factory with a production line. The instructions are in the nucleus. A gene is copied into mRNA, and the copy leaves through a pore in the nuclear envelope." },
            { kind: "bullets", items: ["Ribosomes on the rough endoplasmic reticulum (rough ER) read the mRNA and build the protein, which passes into the rough ER and folds.", "A vesicle carries it to the Golgi apparatus.", "The Golgi apparatus modifies the protein, sorts it and packs it into another vesicle.", "This vesicle moves to the cell membrane, fuses with it and releases the protein. This is exocytosis."] },
            { kind: "example", text: "Plasma cells, which make antibodies, are full of rough ER. You can often guess a cell's job from the organelles that it has most of." },
          ],
          ideas: [
            { idea: "the route of an exported protein", questions: [
              {
                ask: "Which organelle would you expect to find a lot of in a cell that makes and exports antibodies?",
                right: "Rough endoplasmic reticulum", wrong: ["Smooth endoplasmic reticulum", "Lysosomes", "Chloroplasts"],
                why: "Antibodies are proteins, and proteins for export are made by ribosomes on the rough ER. The smooth ER makes lipids, and lysosomes break things down.",
              },
              {
                ask: "Describe the route that a protein takes from the ribosome where it is made to the outside of the cell. Name the organelles and say what happens in each place.",
                points: [["It is made by a ribosome on the rough endoplasmic reticulum", 1, /(rough|RER|endoplasmic)/i], ["A vesicle carries it to the Golgi apparatus", 1, /vesicle[^.]{0,60}golgi|golgi[^.]{0,60}vesicle/i], ["The Golgi apparatus modifies and sorts it", 1, /golgi[^.]{0,80}(modif|sort|pack|process|chang)/i], ["A vesicle fuses with the cell membrane and releases it (exocytosis)", 1, /exocytosis|(fuse|join|merge)[^.]{0,40}membrane/i]],
                model: "A ribosome on the rough endoplasmic reticulum makes the protein, which passes inside and folds. A vesicle carries it to the Golgi apparatus, where it is modified, sorted and packed into another vesicle. That vesicle fuses with the cell membrane and releases the protein by exocytosis.",
                weak: "It is made in the ribosome and then goes to the Golgi, which packages it.",
                good: "Made on the RER, then a vesicle takes it to the Golgi body which modifies and packs it. Another vesicle merges with the cell surface membrane and lets it out.",
              },
            ] },
          ],
        },
        {
          name: "Movement across membranes", summary: "Diffusion, osmosis and active transport.",
          cards: [
            ["What is osmosis?", "The movement of water across a partially permeable membrane, from a dilute solution to a more concentrated one."],
            ["Which kind of transport can move a substance from a low to a high concentration, and what does it need?", "Active transport. It needs a carrier protein and energy from ATP."],
          ],
          notes: [
            { kind: "paragraph", text: "The cell membrane lets some things through and not others. Small molecules without a charge, such as oxygen, slip straight through. They move from where there are many of them to where there are few, which is called diffusion. It costs the cell no energy." },
            { kind: "paragraph", text: "Osmosis is the same idea for water. Water moves across a partially permeable membrane towards the side with more dissolved in it." },
            { kind: "example", text: "Put a red blood cell in pure water, and water moves in until the cell bursts. Put it in very salty water, and it shrinks. A plant cell in pure water swells too, but its wall stops it from bursting." },
            { kind: "paragraph", text: "Active transport goes the other way, from low to high concentration. Carrier proteins in the membrane do the work, and it takes energy from ATP. Root hair cells use it to take in mineral ions that are scarce in the soil." },
            { kind: "added", text: "Water gets through faster than a plain membrane would allow, because many cells have channels for it, called aquaporins. Peter Agre shared the Nobel Prize in Chemistry in 2003 for finding them.", sourceTitle: "The Nobel Prize in Chemistry 2003", sourceUrl: "https://www.nobelprize.org/prizes/chemistry/2003/8752-the-nobel-prize-in-chemistry-2003-2003-5/" },
          ],
          ideas: [
            { idea: "comparing kinds of transport", questions: [
              {
                ask: "A red blood cell is placed in pure water. What happens?",
                right: "Water moves in by osmosis, so the cell swells and may burst",
                wrong: ["Water moves out by osmosis, so the cell shrinks", "Salts move in by osmosis, so the cell swells", "Nothing, because water can't cross the membrane"],
                why: "The inside of the cell is more concentrated than pure water, so water moves in. An animal cell has no wall to stop it from bursting. Osmosis is the movement of water, not of salts.",
              },
              {
                ask: "Compare diffusion with active transport. Refer to the direction of movement, energy and proteins.",
                points: [["Diffusion goes from a high to a low concentration", 1, /diffusion[^.]{0,80}(high[^.]{0,25}low|down)/i], ["Active transport goes from a low to a high concentration", 1, /active[^.]{0,80}(low[^.]{0,25}high|against|up)|(low[^.]{0,25}high|against)[^.]{0,60}active/i], ["Active transport needs energy (ATP), and diffusion doesn't", 1, /ATP|(need|use|require|take|cost)\w*[^.]{0,20}energy|energy[^.]{0,30}(need|use|require)/i], ["Active transport always needs a carrier protein, while small molecules can diffuse straight through the membrane", 1, /carrier|pump|(protein)[^.]{0,60}(active|always|need)|active[^.]{0,80}protein/i]],
                model: "Diffusion moves particles from a high to a low concentration and needs no energy from the cell. Active transport moves them from a low to a high concentration, so it needs energy from ATP. It always uses a carrier protein, while small molecules can diffuse straight through the membrane.",
                weak: "Diffusion is from high to low concentration. Active transport uses energy.",
                good: "Diffusion goes down the gradient and it's passive. Active transport goes against the gradient, so it needs ATP and carrier proteins. Small molecules can just diffuse through the membrane.",
              },
            ] },
          ],
        },
      ],
      related: [
        { text: "Mitochondria and chloroplasts have DNA of their own. Both are thought to descend from bacteria that once lived inside other cells." },
      ],
    },
    {
      name: "Cell division",
      source: "Mitosis handout.docx",
      concepts: [
        {
          name: "Mitosis", summary: "How one cell becomes two with the same chromosomes.",
          cards: [
            ["What are the four stages of mitosis, in order?", "Prophase, metaphase, anaphase, telophase."],
            ["When is the DNA copied?", "In interphase, before mitosis starts."],
          ],
          notes: [
            { kind: "paragraph", text: "Mitosis makes two cells with the same chromosomes as the first one. The body uses it to grow and to repair itself. The DNA is copied before it begins, in interphase, so each chromosome starts out as two identical chromatids that are joined together." },
            { kind: "code", text: "Prophase     chromosomes coil up and become visible\nMetaphase    they line up along the middle\nAnaphase     the chromatids are pulled apart\nTelophase    a nucleus forms at each end\n\nThen the cytoplasm divides, which is called cytokinesis." },
            { kind: "example", text: "A trick for the order: PMAT. For metaphase think of the middle, and for anaphase think of apart." },
          ],
          ideas: [
            { idea: "what happens in mitosis", questions: [
              {
                ask: "Under a microscope, a cell's chromosomes are lined up along its middle. Which stage of mitosis is it in?",
                right: "Metaphase", wrong: ["Prophase", "Anaphase", "Telophase"],
                why: "In metaphase the chromosomes line up along the middle. In anaphase, which comes next, the chromatids are pulled apart.",
              },
              {
                ask: "A human skin cell with 46 chromosomes divides by mitosis. State how many chromosomes each new cell has, and explain how the cell makes sure of this.",
                points: [["Each new cell has 46 chromosomes", 1, /\b46\b/], ["The DNA is copied before mitosis, so each chromosome is made of two identical chromatids", 1, /(DNA|chromosome)[^.]{0,50}(copied|copies|replicat|doubl|duplicat)|(copied|copies|replicat|doubl|duplicat)[^.]{0,50}(DNA|chromosome)/i], ["The chromatids are separated, and one of each pair goes to each end", 1, /(chromatid|copy|copies|half|halves|one)[^.]{0,60}(separat|apart|pulled|split|each (end|side|cell|new)|opposite)/i]],
                model: "Each new cell has 46 chromosomes. The DNA is copied in interphase, so every chromosome enters mitosis as two identical chromatids. In anaphase the chromatids are pulled apart, and one of each pair goes to each end of the cell. So both new cells get a full set.",
                weak: "46, because mitosis makes identical cells.",
                good: "46 each. The DNA gets replicated first in interphase so there are two copies of each chromosome, then the sister chromatids are pulled to opposite ends so each new cell gets one of each.",
              },
            ] },
          ],
        },
      ],
      related: [],
    },
  ],
};
