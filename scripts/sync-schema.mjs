// Generates prisma/schema.active.prisma from the canonical schema, swapping the
// datasource provider. Keeps one source of truth for models.
//
//   node scripts/sync-schema.mjs            -> uses DB_PROVIDER from .env (default sqlite)
//   node scripts/sync-schema.mjs mysql      -> force mysql
//   node scripts/sync-schema.mjs sqlite     -> force sqlite
import { readFileSync, writeFileSync } from "node:fs";

const envFile = readFileSync(new URL("../.env", import.meta.url), "utf8");
const env = Object.fromEntries(
  envFile
    .split(/\r?\n/)
    .filter((line) => line.includes("=") && !line.trim().startsWith("#"))
    .map((line) => {
      const i = line.indexOf("=");
      return [line.slice(0, i).trim(), line.slice(i + 1).trim().replace(/^"|"$/g, "")];
    }),
);

const provider = process.argv[2] || env.DB_PROVIDER || "sqlite";
if (!["mysql", "sqlite"].includes(provider)) {
  console.error(`Unknown provider: ${provider}`);
  process.exit(1);
}

const source = readFileSync(new URL("../prisma/schema.prisma", import.meta.url), "utf8");
const output = source.replace(/provider\s*=\s*"mysql"/, `provider = "${provider}"`);

if (!output.includes(`provider = "${provider}"`)) {
  console.error("Could not find datasource provider to replace.");
  process.exit(1);
}

writeFileSync(new URL("../prisma/schema.active.prisma", import.meta.url), output);
console.log(`prisma/schema.active.prisma written (provider: ${provider})`);

if (provider === "mysql" && env.DATABASE_URL?.startsWith("file:")) {
  console.warn("\nWARNING: DB_PROVIDER=mysql but DATABASE_URL still points at a SQLite file.");
}
