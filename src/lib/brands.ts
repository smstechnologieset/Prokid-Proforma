import { readdir } from "node:fs/promises";
import path from "node:path";

const IMAGE_EXT = /\.(png|jpe?g|webp|svg)$/i;

/** Lists image paths under `public/brands` (e.g. `/brands/acer.png`). */
export async function listBrandLogos(): Promise<string[]> {
  try {
    const dir = path.join(process.cwd(), "public", "brands");
    const entries = await readdir(dir, { withFileTypes: true });
    return entries
      .filter((entry) => entry.isFile() && IMAGE_EXT.test(entry.name))
      .map((entry) => `/brands/${entry.name}`)
      .sort((a, b) => a.localeCompare(b));
  } catch {
    return [];
  }
}

export function slugify(value: string, fallback = "item"): string {
  const slug = value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || fallback;
}

export function normalizeLogoPath(raw: string | null | undefined): string | null {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return null;
  if (trimmed.includes("..")) return null;
  return trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
}
