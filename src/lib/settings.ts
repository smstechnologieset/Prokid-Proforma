import { cache } from "react";
import { prisma } from "./db";

export type SettingsMap = Record<string, string>;

const FALLBACKS: SettingsMap = {
  "company.name": "ProKidTek Computer Technology",
  "company.tagline": "One - Stop Solution for all your computer Needs!",
  "numbering.prefix": "PRO-KID/",
  "numbering.next": "91981",
  "vat.rate": "15",
  "proforma.validityDays": "30",
  "discount.tiers": "[]",
  "brand.strip": "[]",
  "po.reasons": "[]",
  "reminder.days": "7",
  "po.email": "prokidtek1@gmail.com",
  "po.phones": "+251-011-554-08-57\n+251-902-89 99 89\n+251-911-20 06 62",
  "email.subjectTemplate": "Proforma {{ref}} from ProKidTek Computer Technology",
  "email.bodyTemplate":
    "Dear {{contact}},\n\nPlease find the attached proforma {{ref}} dated {{date}}.\n\nYou can also view it in your client portal: {{portalUrl}}\n\nThis proforma is valid until {{validUntil}}.\n\nThank you for your business.\n\nBest Regards,\n{{signatureName}}\n{{signatureTitle}}\nProKidTek Computer Technology",
};

export const getSettings = cache(async (): Promise<SettingsMap> => {
  const rows = await prisma.setting.findMany();
  const map: SettingsMap = { ...FALLBACKS };
  for (const row of rows) map[row.key] = row.value;
  return map;
});

export async function setSetting(key: string, value: string) {
  await prisma.setting.upsert({
    where: { key },
    update: { value },
    create: { key, value },
  });
}

export async function setSettings(values: SettingsMap) {
  await prisma.$transaction(
    Object.entries(values).map(([key, value]) =>
      prisma.setting.upsert({ where: { key }, update: { value }, create: { key, value } }),
    ),
  );
}

export function settingNumber(map: SettingsMap, key: string, fallback = 0) {
  const n = Number(map[key]);
  return Number.isFinite(n) ? n : fallback;
}

export function settingJson<T>(map: SettingsMap, key: string, fallback: T): T {
  try {
    const raw = map[key];
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export type DiscountTier = { min: number; max: number; pct: number };

export function getDiscountTiers(map: SettingsMap): DiscountTier[] {
  return settingJson<DiscountTier[]>(map, "discount.tiers", []);
}

export function tierPctForQty(qty: number, tiers: DiscountTier[]): number | null {
  const tier = tiers.find((t) => qty >= t.min && qty <= t.max);
  return tier ? tier.pct : null;
}

export function getLossReasons(map: SettingsMap): string[] {
  return settingJson<string[]>(map, "po.reasons", []);
}
