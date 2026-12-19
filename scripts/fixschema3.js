const fs = require("fs");
let s = fs.readFileSync("prisma/schema.prisma", "utf8");
s = s.replace("  responses     StudentResponse[]\n", "");
s = s.replace("  questions   Question[]\n", "");
s = s.replace("  errors      ImportError[]\n", "");
s = s.replace("  mockTests   MockTest[]\n", "");
fs.writeFileSync("prisma/schema.prisma", s);
console.log("done");
