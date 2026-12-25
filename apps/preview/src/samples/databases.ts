import type { Sample } from "../sample.ts";

const tables = "```\nstudent            enrolment\nid  name           student_id  module\n1   Ada            1           Databases\n2   Alan           1           Networks\n3   Grace          3           Databases\n```";

export const databases: Sample = {
  name: "Databases",
  categories: [
    {
      name: "The relational model",
      source: "Lecture 1 relational model.pptx",
      concepts: [
        {
          name: "Keys", summary: "How rows are told apart, and how one table points at another.",
          cards: [
            ["What is a primary key?", "The candidate key that was chosen to identify each row. It is unique and never null."],
            ["What does a foreign key guarantee?", "That every value in it, unless it is null, exists as a key in the table it points at."],
          ],
          notes: [
            { kind: "paragraph", text: "A table stores one kind of thing, with one row for each. To talk about a row you need something that identifies it. A candidate key is a set of columns that does this with none to spare. A table can have several, and one of them is chosen as the primary key." },
            { kind: "example", text: "A student has a student number and a university email address. Both are candidate keys. The number makes the better primary key, because it never changes." },
            { kind: "paragraph", text: "A foreign key is a column that holds a key of another table. It is how rows point at each other. The database checks it, so you can't add an enrolment for a student who doesn't exist." },
            { kind: "added", text: "The idea of storing data as tables, or relations, comes from a paper that Edgar Codd wrote at IBM in 1970.", sourceTitle: "Communications of the ACM: Happy birthday, RDBMS!", sourceUrl: "https://cacm.acm.org/news/happy-birthday-rdbms/" },
          ],
          ideas: [
            { idea: "what a foreign key enforces", questions: [
              {
                ask: "enrolment.student_id is a foreign key that points at student.id. Which of these does the database refuse?",
                right: "Adding an enrolment for student 999, who isn't in the student table",
                wrong: ["Adding two enrolments for the same student", "Adding a student who has no enrolments", "Deleting an enrolment whose student still exists"],
                why: "Every value in the foreign key must exist in the table it points at. Nothing says that a student needs an enrolment, or may have only one.",
              },
              {
                ask: "Explain what a candidate key, a primary key and a foreign key are.",
                points: [["A candidate key is a smallest set of columns that identifies every row", 1, /candidate[^.]{0,80}(identif|unique)/i], ["The primary key is the candidate key that was chosen", 1, /primary[^.]{0,60}(chosen|choose|pick|select|one of|main)/i], ["A foreign key holds a key of another table (or of the same one)", 1, /foreign[^.]{0,80}(another|other|different|refer|point|link)/i]],
                model: "A candidate key is a set of columns that identifies every row, with no column that could be left out. The primary key is the candidate key that was chosen for the table. A foreign key is a column, or several, that holds a key of another table and so points at one of its rows.",
                weak: "A primary key is unique for every row, and a foreign key links to another table.",
                good: "Candidate key: smallest set of columns that uniquely identifies a row. Primary key: the one of those you pick. Foreign key: refers to the key of a different table.",
              },
            ] },
          ],
        },
        {
          name: "Joins", summary: "Combining rows from two tables, with or without the ones that don't match.",
          cards: [
            ["What is the difference between an inner join and a left join?", "An inner join keeps only the rows that match. A left join also keeps rows of the left table without a match, with NULL in the other table's columns."],
            ["Which query lists the students who aren't enrolled in anything?", "```sql\nSELECT s.name\nFROM student s\nLEFT JOIN enrolment e ON e.student_id = s.id\nWHERE e.student_id IS NULL;\n```"],
          ],
          notes: [
            { kind: "paragraph", text: "A join puts rows of two tables side by side wherever a condition holds. If a student has three enrolments, the student's row appears three times." },
            { kind: "code", text: "SELECT s.name, e.module\nFROM student s\nLEFT JOIN enrolment e ON e.student_id = s.id;\n\nAda     Databases\nAda     Networks\nAlan    NULL\nGrace   Databases" },
            { kind: "paragraph", text: "Alan isn't enrolled in anything. An inner join would leave him out without a word. A left join keeps him and fills the gap with NULL." },
          ],
          ideas: [
            { idea: "inner and left joins", questions: [
              {
                ask: `How many rows does this query return?\n\`\`\`sql\nSELECT * FROM student s LEFT JOIN enrolment e ON e.student_id = s.id;\n\`\`\`\n${tables}`,
                right: "4", wrong: ["3", "5", "9"],
                why: "Ada matches twice and Grace once. Alan matches nothing, but a left join keeps him with NULLs: 2 + 1 + 1. An inner join gives 3, and 9 is every student paired with every enrolment.",
              },
              {
                ask: `Write a query that lists the name of every student with the number of modules they take, including 0 for a student without any. Then explain why an inner join wouldn't work.\n${tables}`,
                points: [["A left join from student to enrolment", 1, /left (outer )?join/i], ["Grouped by student", 1, /group by/i], ["It counts a column of enrolment, so that a student without any gets 0 and not 1", 1, /count\s*\(\s*(e\b|enrolment|module|student_id)/i], ["An inner join would drop the students who have no enrolment", 1, /(inner|alan)[^.]{0,90}(drop|leav|miss|remov|lose|lost|only|without|exclud|disappear|not (show|appear|be))/i]],
                model: "SELECT s.name, COUNT(e.module) FROM student s LEFT JOIN enrolment e ON e.student_id = s.id GROUP BY s.id, s.name;\n\nCOUNT(e.module) skips NULLs, so Alan gets 0. COUNT(*) would give him 1. An inner join would drop him, because no enrolment matches.",
                weak: "SELECT name, COUNT(*) FROM student JOIN enrolment ON student_id = id GROUP BY name",
                good: "SELECT s.name, COUNT(e.module) FROM student s LEFT JOIN enrolment e ON s.id = e.student_id GROUP BY s.id, s.name. With an inner join Alan would disappear, because he has no enrolments.",
              },
            ] },
          ],
        },
      ],
      related: [],
    },
    {
      name: "Normalisation",
      source: "Lecture 2 normal forms.pptx",
      concepts: [
        {
          name: "Third normal form", summary: "Storing each fact once, so that tables can't contradict themselves.",
          cards: [
            ["What does the dependency A → B say about two columns?", "Rows with the same A always have the same B."],
            ["When is a table in third normal form?", "When, for every dependency X → A that isn't trivial, X contains a key or A is part of one."],
          ],
          notes: [
            { kind: "paragraph", text: "If a fact is stored in many rows, someone will change it in one and forget the others. Normalising a table means splitting it until each fact is stored once." },
            { kind: "example", text: "In staff(id, name, dept, dept_phone), the phone number belongs to the department and not to the person. With 40 people in a department, it is stored 40 times." },
            { kind: "paragraph", text: "The key is id, and it decides the department, which decides the phone number: id → dept → dept_phone. This is called a transitive dependency, and third normal form doesn't allow it. The cure is a table for departments." },
            { kind: "code", text: "staff(id, name, dept)\ndepartment(dept, dept_phone)" },
          ],
          ideas: [
            { idea: "finding a transitive dependency", questions: [
              {
                ask: "The table staff(id, name, dept, dept_phone) has the key id and the extra dependency dept → dept_phone. Every value is a single one. What is the highest normal form it is in?",
                right: "Second normal form", wrong: ["First normal form", "Third normal form", "Boyce–Codd normal form"],
                why: "The key is one column, so nothing can depend on only part of it, and the table is in second normal form. dept_phone depends on the key through dept, so it isn't in third.",
              },
              {
                ask: "In staff(id, name, dept, dept_phone), id is the key and dept → dept_phone. Explain a problem that can come up when a department's phone number changes. Then split the table so that it is in third normal form.",
                points: [["The number is stored once for every member of the department", 1, /(each|every|many|multiple|several|all)[^.]{0,50}(row|staff|member|person|people|employee|time)/i], ["If only some of the rows are changed, they contradict each other", 1, /(some|one|only|miss|forget|not all)[^.]{0,90}(differ|contradict|inconsisten|disagree|wrong|old|two)|inconsisten|anomal/i], ["staff(id, name, dept)", 1, /\(\s*id\s*,\s*name\s*,\s*dept\s*\)/i], ["department(dept, dept_phone)", 1, /\(\s*dept\w*\s*,\s*(dept_)?phone\s*\)/i]],
                model: "The number is stored once for every member of the department. If someone changes it in some rows and misses others, the table holds two different numbers for one department. Splitting it into staff(id, name, dept) and department(dept, dept_phone) stores each number once.",
                weak: "You have to change the phone number in every row, which is a lot of work.",
                good: "The phone number is repeated for every person in the department, so if you miss one row the data is inconsistent. Split into staff(id, name, dept) and dept(dept, dept_phone).",
              },
            ] },
          ],
        },
      ],
      related: [
        { text: "Data for reports is often left unnormalised on purpose. Joins are slow on very large tables, and nobody edits the rows." },
      ],
    },
    {
      name: "Transactions",
      source: "Lecture 3 transactions.pptx",
      concepts: [
        {
          name: "ACID", summary: "What a transaction promises, even when something fails half-way through.",
          cards: [
            ["What do the letters ACID stand for?", "Atomicity, consistency, isolation and durability."],
            ["What does atomicity promise?", "Either all of a transaction's changes happen, or none of them do."],
          ],
          notes: [
            { kind: "paragraph", text: "A transaction groups several changes into one. Moving money is the usual example: take £50 from one account and add it to another. If only half of that happened, money would vanish." },
            { kind: "code", text: "BEGIN;\nUPDATE account SET balance = balance - 50 WHERE id = 'A';\nUPDATE account SET balance = balance + 50 WHERE id = 'B';\nCOMMIT;" },
            { kind: "bullets", items: ["Atomicity: all of it happens, or none of it.", "Consistency: it leads from one valid state to another, so the rules of the tables still hold.", "Isolation: transactions that run at the same time don't see each other's unfinished work.", "Durability: once it is committed, it survives a crash."] },
            { kind: "added", text: "Full isolation is slow, so databases let you choose how much you need. PostgreSQL's default, Read Committed, only promises that you never see changes that haven't been committed.", sourceTitle: "PostgreSQL documentation: Transaction isolation", sourceUrl: "https://www.postgresql.org/docs/current/transaction-iso.html" },
          ],
          ideas: [
            { idea: "matching failures to the ACID properties", questions: [
              {
                ask: "The power fails just after a customer is told “payment complete”. After the restart, the payment is gone. Which property was broken?",
                right: "Durability", wrong: ["Atomicity", "Consistency", "Isolation"],
                why: "The transaction had been committed, so its changes should have survived the crash.",
              },
              {
                ask: "A transfer takes £50 from account A and adds it to account B. Explain what atomicity and isolation each protect against here. Give an example for both.",
                points: [["Atomicity: either both changes happen or neither does", 1, /(both|all)[^.]{0,40}(or (none|neither|nothing)|neither)/i], ["For example, a crash after the first change can't leave £50 missing", 1, /(crash|fail|power|error|stops)[^.]{0,120}(50|money|vanish|missing|lost|undo|undone|roll)/i], ["Isolation: other transactions can't see the transfer half done", 1, /(other|another|same time|concurrent)[^.]{0,80}(see|read|half|unfinished|interfere)/i], ["For example, a total worked out during the transfer can't come out £50 short", 1, /(total|sum|add(s|ing)? up|report|balance|read)[^.]{0,80}(50|short|less|wrong|middle|half|during)/i]],
                model: "Atomicity means that either both changes happen or neither does. If the system crashes after taking £50 from A, the change is undone, so no money vanishes. Isolation means that transactions running at the same time can't see the transfer half done. A report that adds up all balances in the middle of it can't come out £50 short.",
                weak: "Atomicity means both of the updates happen or neither, and isolation means that it is separate from the others.",
                good: "Atomicity: both updates happen or none, so if it crashes after taking the money from A it gets rolled back and the £50 isn't lost. Isolation: another transaction can't see it half finished, e.g. someone adding up the total during the transfer would get £50 too little.",
              },
            ] },
          ],
        },
      ],
      related: [],
    },
  ],
};
