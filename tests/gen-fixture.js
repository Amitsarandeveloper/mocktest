const fs = require("fs");
const path = require("path");

const OUT = path.join(__dirname, "tests", "fixture.docx");

function esc(t) {
  return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function cell(text, opts = {}) {
  const span = opts.colspan ? ` w:gridspan="${opts.colspan}"` : "";
  const vmerge = opts.vmerge ? ` w:vmerge="restart"` : "";
  const tcPr = `<w:tcPr><w:tcW w:w="${opts.width || 2000}" w:type="dxa"${span}/>${vmerge}</w:tcPr>`;
  const runs = String(text).split("\n").map((part) => `<w:r><w:t xml:space="preserve">${esc(part)}</w:t></w:r>`).join("");
  return `<w:tc>${tcPr}<w:p>${runs}</w:p></w:tc>`;
}

function row(cells) {
  return `<w:tr>${cells.map((c) => c).join("")}</w:tr>`;
}

function questionBlock(q) {
  // 8 rows x 3 cols
  const r = [
    row([cell("Question"), cell(q.question), cell("")]),
    row([cell("Type"), cell("multiple_choice"), cell("")]),
    row([cell("Option"), cell(q.options[0].text), cell(q.options[0].correct ? "correct" : "incorrect")]),
    row([cell("Option"), cell(q.options[1].text), cell(q.options[1].correct ? "correct" : "incorrect")]),
    row([cell("Option"), cell(q.options[2].text), cell(q.options[2].correct ? "correct" : "incorrect")]),
    row([cell("Option"), cell(q.options[3].text), cell(q.options[3].correct ? "correct" : "incorrect")]),
    row([cell("Solution"), cell(q.solution), cell("")]),
    row([cell("Marks"), cell(q.positiveMarks), cell(q.negativeMarks)]),
  ];
  return `<w:tbl><w:tblPr><w:tblW w:w="6000" w:type="dxa"/></w:tblPr><w:tblGrid><w:gridCol w:w="2000"/><w:gridCol w:w="2000"/><w:gridCol w:w="2000"/></w:tblGrid>${r.join("")}</w:tbl>`;
}

const docBody = [
  questionBlock({
    question: "Who introduced the concept of the Fourth Estate? चौथे स्तंभ की अवधारणा किसने प्रस्तुत की?",
    options: [
      { text: "Edmund Burke / एडमंड बर्क", correct: true },
      { text: "Walter Lippmann / वाल्टर लिपमैन", correct: false },
      { text: "Harold Lasswell / हेरोल्ड लासवेल", correct: false },
      { text: "Marshall McLuhan / मार्शल मैकलुहान", correct: false },
    ],
    solution: "Edmund Burke coined the term Fourth Estate. एडमंड बर्क ने चौथा स्तंभ शब्द गढ़ा।",
    positiveMarks: 1,
    negativeMarks: 0,
  }),
  questionBlock({
    question: "Which year was the first newspaper in India published?",
    options: [
      { text: "1780", correct: true },
      { text: "1857", correct: false },
      { text: "1947", correct: false },
      { text: "1900", correct: false },
    ],
    solution: "Bengal Gazette, 1780.",
    positiveMarks: 1,
    negativeMarks: 0,
  }),
  // Malformed: missing correctness
  `<w:tbl><w:tblPr><w:tblW w:w="6000" w:type="dxa"/></w:tblPr><w:tblGrid><w:gridCol w:w="2000"/><w:gridCol w:w="2000"/><w:gridCol w:w="2000"/></w:tblGrid>` +
  row([cell("Question"), cell("Bad question"), cell("")]) +
  row([cell("Type"), cell("multiple_choice"), cell("")]) +
  row([cell("Option"), cell("A"), cell("")]) +
  row([cell("Option"), cell("B"), cell("")]) +
  row([cell("Option"), cell("C"), cell("")]) +
  row([cell("Option"), cell("D"), cell("")]) +
  row([cell("Solution"), cell("sol"), cell("")]) +
  row([cell("Marks"), cell("1"), cell("0")]) +
  `</w:tbl>`,
].join("");

const xml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:body>${docBody}</w:body>
</w:document>`;

const contentTypes = `<?xml version="1.0" encoding="UTF-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;

const rels = `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

const docRels = `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"/>`;

const zip = new (require("jszip"))();
zip.file("[Content_Types].xml", contentTypes);
zip.file("_rels/.rels", rels);
zip.file("word/_rels/document.xml.rels", docRels);
zip.file("word/document.xml", xml);

zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }).then((buf) => {
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, buf);
  console.log("Wrote fixture", OUT, buf.length, "bytes");
});
