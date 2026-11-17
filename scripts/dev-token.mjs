// Dev helper: prints a session JWT for a user, so local tooling can call the API.
// Usage: node scripts/dev-token.mjs <userId>
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";

const env = Object.fromEntries(
  readFileSync(new URL("../.env", import.meta.url), "utf8")
    .split(/\r?\n/)
    .filter((line) => line.includes("=") && !line.trim().startsWith("#"))
    .map((line) => {
      const i = line.indexOf("=");
      return [line.slice(0, i).trim(), line.slice(i + 1).trim().replace(/^"|"$/g, "")];
    }),
);

const userId = process.argv[2];
if (!userId) throw new Error("Pass a user id");

const b64 = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
const header = b64({ alg: "HS256", typ: "JWT" });
const now = Math.floor(Date.now() / 1000);
const payload = b64({ sub: userId, iat: now, exp: now + 3600 });
const signature = createHmac("sha256", env.AUTH_SECRET).update(`${header}.${payload}`).digest("base64url");

console.log(`${header}.${payload}.${signature}`);
