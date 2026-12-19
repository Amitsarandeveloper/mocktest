const fs = require("fs");
const fs2 = require("fs");
const dirs = [
  "src/app/api/questions",
  "src/app/api/questions/[id]",
  "src/app/api/import",
  "src/app/api/mock-tests",
  "src/app/api/mock-tests/[id]",
  "src/app/api/attempts",
  "src/app/api/attempts/[id]",
  "src/app/api/attempts/[id]/responses",
  "src/app/api/attempts/[id]/submit",
  "src/app/api/subjects",
  "src/app/api/topics",
  "src/app/api/exams",
  "src/app/api/drive/connect",
  "src/app/api/auth/login",
  "src/app/api/auth/logout",
  "src/app/api/auth/register",
  "src/app/api/auth/google/callback",
];
let count = 0;
for (const d of dirs) {
  const f = d + "/route.ts";
  if (!fs2.existsSync(f)) continue;
  let s = fs.readFileSync(f, "utf8");
  const before = s;
  s = s.replace("export const runtime = \"nodejs\";\n", "");
  if (s !== before) { fs.writeFileSync(f, s); count++; }
}
console.log("removed runtime from", count, "files");
