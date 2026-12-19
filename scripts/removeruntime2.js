const fs = require("fs");
for (const f of ["src/app/api/import/approve/route.ts", "src/app/api/import/history/route.ts", "src/app/api/import/upload/route.ts"]) {
  let s = fs.readFileSync(f, "utf8");
  s = s.replace("export const runtime = \"nodejs\";\n", "");
  fs.writeFileSync(f, s);
  console.log("cleaned", f);
}
