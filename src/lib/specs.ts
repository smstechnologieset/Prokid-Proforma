export type SpecField = { key: string; label: string; placeholder?: string; wide?: boolean };

export const SPEC_FIELDS: SpecField[] = [
  { key: "brand", label: "Brand", placeholder: "Lenovo" },
  { key: "series", label: "Series", placeholder: "ThinkPad T14 Gen 5" },
  { key: "model", label: "Item model number", placeholder: "21ML" },
  { key: "processor", label: "Processor", placeholder: "Intel Core Ultra 5 125U" },
  { key: "memory", label: "Computer Memory", placeholder: "16GB DDR5 RAM" },
  { key: "storage", label: "Hard Drive", placeholder: "512 GB SSD" },
  { key: "graphics", label: "Graphics Coprocessor", placeholder: "Integrated Intel Graphics" },
  { key: "display", label: "Display", placeholder: '14" WUXGA IPS' },
  { key: "os", label: "Operating System", placeholder: "Windows 11 Pro 64 bit" },
  { key: "ports", label: "Number of USB 3.0 Ports", placeholder: "2" },
  { key: "wireless", label: "Wireless Type", placeholder: "802.11ax" },
  { key: "weight", label: "Item Weight", placeholder: "5.09 pounds" },
  { key: "dimensions", label: "Product Dimensions", placeholder: "12.51 x 8.93 x 0.7 inches" },
  { key: "color", label: "Color", placeholder: "Black" },
  { key: "warranty", label: "Warranty", placeholder: "Two Years Warranty" },
];

export const SPEC_EXTRA_LABEL = "other";
export const SPEC_EXTRA_LABEL_TEXT = "Other Technical Details";

export type SpecsMap = Record<string, string>;

export function parseSpecs(json?: string | null): SpecsMap {
  if (!json) return {};
  try {
    const parsed = JSON.parse(json);
    if (!parsed || typeof parsed !== "object") return {};
    const out: SpecsMap = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof v === "string" && v.trim()) out[k] = v.trim();
    }
    return out;
  } catch {
    return {};
  }
}

export function renderSpecs(specs: SpecsMap): string {
  const lines: string[] = [];
  for (const field of SPEC_FIELDS) {
    const value = specs[field.key];
    if (value) lines.push(`${field.label} ${value}`);
  }
  const extra = specs[SPEC_EXTRA_LABEL];
  if (extra) lines.push(`${SPEC_EXTRA_LABEL_TEXT} ${extra}`);
  return lines.join("\n");
}

export function specsSummary(specs: SpecsMap): string {
  return [specs.processor, specs.memory, specs.storage, specs.display, specs.warranty]
    .filter(Boolean)
    .join(" · ");
}

export function emptySpecs(): SpecsMap {
  return {};
}
