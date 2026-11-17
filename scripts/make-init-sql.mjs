// Writes prisma/init.sql as UTF-8 (no BOM) so phpMyAdmin can lint/import it.
// PowerShell's `>` writes UTF-16 on Windows, which produces spurious
// "Unexpected character (near `)" static-analysis errors.
import { execSync } from "node:child_process";
import { writeFileSync } from "node:fs";

const sql = execSync(
  "npx prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script",
  { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"], maxBuffer: 10 * 1024 * 1024 },
);

writeFileSync(new URL("../prisma/init.sql", import.meta.url), sql, "utf8");
console.log(`prisma/init.sql written (${sql.length} chars, UTF-8)`);
