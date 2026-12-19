const fs = require("fs");
let s = fs.readFileSync("src/lib/parsers/index.ts", "utf8");
s = s.replace(/case FileFormat\.([A-Z]+):/g, 'case "$1":');
s = s.replace(/fileFormat: FileFormat\.([A-Z]+),/g, 'fileFormat: "$1",');
fs.writeFileSync("src/lib/parsers/index.ts", s);
console.log("done");
