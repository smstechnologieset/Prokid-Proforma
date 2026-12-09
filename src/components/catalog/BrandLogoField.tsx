"use client";

import { useState } from "react";
import { Input, Select } from "@/components/ui";

const CUSTOM = "__custom__";

export function BrandLogoField({
  name,
  availableLogos,
  value,
  defaultValue = "",
  onChange,
  compact = false,
}: {
  name?: string;
  availableLogos: string[];
  value?: string;
  defaultValue?: string;
  onChange?: (next: string) => void;
  compact?: boolean;
}) {
  const controlled = value !== undefined;
  const [internal, setInternal] = useState(defaultValue);
  const current = controlled ? value : internal;

  const isPreset = current === "" || availableLogos.includes(current);
  const [customMode, setCustomMode] = useState(!isPreset);

  function update(next: string) {
    if (!controlled) setInternal(next);
    onChange?.(next);
  }

  const selectValue = customMode ? CUSTOM : current;

  return (
    <div className="space-y-1.5">
      {name ? <input type="hidden" name={name} value={current} /> : null}
      <div className="flex items-center gap-2">
        <Select
          value={selectValue}
          onChange={(e) => {
            const picked = e.target.value;
            if (picked === CUSTOM) {
              setCustomMode(true);
              if (availableLogos.includes(current)) update("");
            } else {
              setCustomMode(false);
              update(picked);
            }
          }}
          className={compact ? "py-1.5 text-xs" : undefined}
        >
          <option value="">No PDF strip logo</option>
          {availableLogos.map((logo) => (
            <option key={logo} value={logo}>
              {logo}
            </option>
          ))}
          <option value={CUSTOM}>Custom path…</option>
        </Select>
        {current ? (
          <span className="flex h-9 w-12 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white p-1">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={current} alt="" className="max-h-full max-w-full object-contain" />
          </span>
        ) : null}
      </div>

      {customMode ? (
        <Input
          value={current}
          onChange={(e) => update(e.target.value)}
          placeholder="/brands/samsung.png"
          className={compact ? "py-1.5 text-xs" : undefined}
        />
      ) : null}
    </div>
  );
}
