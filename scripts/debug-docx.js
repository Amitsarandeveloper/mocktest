const fs = require("fs");
const mammoth = require("mammoth");
const buf = fs.readFileSync("tests/fixture.docx");
mammoth.convertToHtml({ buffer: buf }).then((r) => {
  console.log("MESSAGES", r.messages);
  const html = r.value;
  console.log("HTML length", html.length);
  const tableCount = (html.match(/<table>/g) || []).length;
  console.log("TABLE COUNT", tableCount);
  console.log("FIRST 2000 CHARS:");
  console.log(html.substring(0, 2000));
});
