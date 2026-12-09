"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, ChevronDown, Loader2, Package, Plus, Search, Trash2, User, X } from "lucide-react";
import { Button, Card, CardHeader, Field, Input, Select, Textarea, cx } from "@/components/ui";
import { computeTotals, round2, type VatMode } from "@/lib/totals";
import { money } from "@/lib/money";
import { quickCreateCustomer } from "@/actions/customers";
import { quickCreateBrand, quickCreateCategory, quickCreateProduct } from "@/actions/catalog";
import { saveProformaAction } from "@/actions/proformas";
import { BrandLogoField } from "@/components/catalog/BrandLogoField";

export type BuilderProduct = {
  id: string;
  name: string;
  brandName: string;
  categoryName: string;
  price: number;
  specsText: string;
};

export type BuilderCustomer = {
  id: string;
  name: string;
  city: string;
  email: string;
  phone: string;
};

export type BuilderLine = {
  uid: string;
  productId: string | null;
  brandName: string;
  description: string;
  specsText: string;
  specsJson: string;
  qty: string;
  unitPrice: string;
  discountPct: string;
  discountSource: "AUTO" | "MANUAL" | "NONE";
};

export type BuilderInitial = {
  id?: string;
  customerId: string;
  customerName: string;
  issueDate: string;
  validUntil: string;
  vatMode: VatMode;
  proformaDiscountType: "NONE" | "PERCENT" | "AMOUNT";
  proformaDiscountValue: string;
  deliveryTerms: string;
  paymentTerms: string;
  notes: string;
  items: BuilderLine[];
};

export type BuilderOption = { id: string; name: string };
export type Tier = { min: number; max: number; pct: number };

function newLine(partial?: Partial<BuilderLine>): BuilderLine {
  return {
    uid: crypto.randomUUID(),
    productId: null,
    brandName: "",
    description: "",
    specsText: "",
    specsJson: "",
    qty: "1",
    unitPrice: "0",
    discountPct: "0",
    discountSource: "AUTO",
    ...partial,
  };
}

function tierFor(qty: number, tiers: Tier[]): Tier | undefined {
  return tiers.find((t) => qty >= t.min && qty <= t.max);
}

export function ProformaBuilder({
  initial,
  customers,
  products,
  brands,
  categories,
  availableLogos = [],
  tiers,
  vatRate,
  validityDays,
  defaultDelivery,
  defaultPayment,
}: {
  initial: BuilderInitial;
  customers: BuilderCustomer[];
  products: BuilderProduct[];
  brands: BuilderOption[];
  categories: BuilderOption[];
  availableLogos?: string[];
  tiers: Tier[];
  vatRate: number;
  validityDays: number;
  defaultDelivery: string;
  defaultPayment: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const [customerList, setCustomerList] = useState(customers);
  const [customerId, setCustomerId] = useState(initial.customerId);
  const [customerQuery, setCustomerQuery] = useState("");
  const [customerOpen, setCustomerOpen] = useState(false);
  const [showNewCustomer, setShowNewCustomer] = useState(false);

  const [productList, setProductList] = useState(products);
  const [brandList, setBrandList] = useState(brands);
  const [categoryList, setCategoryList] = useState(categories);

  const [lines, setLines] = useState<BuilderLine[]>(
    initial.items.length ? initial.items : [newLine()],
  );
  const [productQuery, setProductQuery] = useState("");
  const [showNewProduct, setShowNewProduct] = useState(false);

  const [issueDate, setIssueDate] = useState(initial.issueDate);
  const [validUntil, setValidUntil] = useState(initial.validUntil);
  const [validTouched, setValidTouched] = useState(Boolean(initial.id));
  const [vatMode, setVatMode] = useState<VatMode>(initial.vatMode);
  const [discountType, setDiscountType] = useState(initial.proformaDiscountType);
  const [discountValue, setDiscountValue] = useState(initial.proformaDiscountValue);
  const [deliveryTerms, setDeliveryTerms] = useState(initial.deliveryTerms || defaultDelivery);
  const [paymentTerms, setPaymentTerms] = useState(initial.paymentTerms || defaultPayment);
  const [notes, setNotes] = useState(initial.notes);

  const [error, setError] = useState("");
  const [openSpecs, setOpenSpecs] = useState<Record<string, boolean>>({});

  const selectedCustomer = customerList.find((c) => c.id === customerId);

  const totals = computeTotals(
    lines.map((line) => ({
      qty: Number(line.qty) || 0,
      unitPrice: Number(line.unitPrice) || 0,
      discountPct: Number(line.discountPct) || 0,
    })),
    {
      vatMode,
      vatRate,
      proformaDiscountType: discountType === "NONE" ? null : discountType,
      proformaDiscountValue: Number(discountValue) || 0,
    },
  );

  const filteredCustomers = useMemo(() => {
    const q = customerQuery.trim().toLowerCase();
    const list = q
      ? customerList.filter(
          (c) =>
            c.name.toLowerCase().includes(q) ||
            c.city.toLowerCase().includes(q) ||
            c.email.toLowerCase().includes(q),
        )
      : customerList;
    return list.slice(0, 8);
  }, [customerQuery, customerList]);

  const filteredProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    if (!q) return productList.slice(0, 6);
    return productList
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.brandName.toLowerCase().includes(q) ||
          p.categoryName.toLowerCase().includes(q),
      )
      .slice(0, 8);
  }, [productQuery, productList]);

  function updateLine(uid: string, patch: Partial<BuilderLine>) {
    setLines((current) => current.map((line) => (line.uid === uid ? { ...line, ...patch } : line)));
  }

  function changeQty(uid: string, value: string) {
    setLines((current) =>
      current.map((line) => {
        if (line.uid !== uid) return line;
        const qty = Number(value) || 0;
        if (line.discountSource === "MANUAL") return { ...line, qty: value };
        const tier = tierFor(qty, tiers);
        return {
          ...line,
          qty: value,
          discountPct: String(tier?.pct ?? 0),
          discountSource: "AUTO",
        };
      }),
    );
  }

  function changeDiscount(uid: string, value: string) {
    updateLine(uid, { discountPct: value, discountSource: "MANUAL" });
  }

  function useAutoDiscount(uid: string) {
    setLines((current) =>
      current.map((line) => {
        if (line.uid !== uid) return line;
        const tier = tierFor(Number(line.qty) || 0, tiers);
        return { ...line, discountPct: String(tier?.pct ?? 0), discountSource: "AUTO" };
      }),
    );
  }

  function addProduct(product: BuilderProduct) {
    setLines((current) => {
      const blank = current.length === 1 && !current[0].description ? [] : current;
      const qty = 1;
      const tier = tierFor(qty, tiers);
      return [
        ...blank,
        newLine({
          productId: product.id,
          brandName: product.brandName,
          description: product.name,
          specsText: product.specsText,
          unitPrice: String(product.price),
          discountPct: String(tier?.pct ?? 0),
          discountSource: "AUTO",
        }),
      ];
    });
    setProductQuery("");
  }

  function addCustomLine() {
    setLines((current) => [...current, newLine()]);
  }

  function removeLine(uid: string) {
    setLines((current) => (current.length === 1 ? current : current.filter((l) => l.uid !== uid)));
  }

  function changeIssueDate(value: string) {
    setIssueDate(value);
    if (!validTouched && value) {
      const d = new Date(value);
      d.setDate(d.getDate() + validityDays);
      setValidUntil(d.toISOString().slice(0, 10));
    }
  }

  function save() {
    setError("");
    if (!customerId) return setError("Choose a customer first.");
    if (!lines.length) return setError("Add at least one line item.");
    if (lines.some((l) => !l.description.trim())) {
      return setError("Every line needs a description.");
    }
    if (lines.some((l) => Number(l.qty) < 1)) {
      return setError("Every line needs a quantity of at least 1.");
    }

    startTransition(async () => {
      const result = await saveProformaAction({
        id: initial.id,
        customerId,
        issueDate,
        validUntil,
        vatMode,
        proformaDiscountType: discountType,
        proformaDiscountValue: Number(discountValue) || 0,
        currency: "ETB",
        deliveryTerms,
        paymentTerms,
        notes,
        items: lines.map((line) => ({
          productId: line.productId,
          brandName: line.brandName,
          description: line.description,
          specsText: line.specsText,
          specsJson: line.specsJson || null,
          qty: Number(line.qty) || 1,
          unitPrice: Number(line.unitPrice) || 0,
          discountPct: Number(line.discountPct) || 0,
          discountSource: line.discountSource,
        })),
      });

      if (result.ok) {
        router.push(`/proformas/${result.id}`);
      } else {
        setError(result.error);
      }
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            {initial.id ? "Edit proforma" : "New proforma"}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {initial.id
              ? "Changes are saved to the draft. Sent proformas are locked."
              : "The reference number is assigned automatically when you save."}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => router.back()} type="button">
            Cancel
          </Button>
          <Button onClick={save} disabled={pending} type="button">
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {pending ? "Saving…" : "Save proforma"}
          </Button>
        </div>
      </div>

      {error ? (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {error}
        </div>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-5">
          {/* Customer */}
          <Card>
            <CardHeader
              title="Customer"
              description="Pick an existing customer or create a new one."
              action={
                <Button size="sm" variant="secondary" type="button" onClick={() => setShowNewCustomer(true)}>
                  <Plus className="h-3.5 w-3.5" /> New customer
                </Button>
              }
            />
            <div className="p-4">
              {selectedCustomer ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-brand-200 bg-brand-50/60 px-4 py-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{selectedCustomer.name}</p>
                    <p className="text-xs text-slate-600">
                      {[selectedCustomer.city, selectedCustomer.phone, selectedCustomer.email]
                        .filter(Boolean)
                        .join(" · ") || "No contact details"}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    type="button"
                    onClick={() => {
                      setCustomerId("");
                      setCustomerOpen(true);
                    }}
                  >
                    Change
                  </Button>
                </div>
              ) : (
                <div className="relative">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      className="input pl-9"
                      placeholder="Search customers by name, city or email…"
                      value={customerQuery}
                      onFocus={() => setCustomerOpen(true)}
                      onChange={(e) => {
                        setCustomerQuery(e.target.value);
                        setCustomerOpen(true);
                      }}
                    />
                  </div>
                  {customerOpen ? (
                    <div className="absolute z-20 mt-1 w-full overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg">
                      {filteredCustomers.length ? (
                        filteredCustomers.map((customer) => (
                          <button
                            key={customer.id}
                            type="button"
                            onClick={() => {
                              setCustomerId(customer.id);
                              setCustomerOpen(false);
                              setCustomerQuery("");
                            }}
                            className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left text-sm hover:bg-slate-50"
                          >
                            <span>
                              <span className="font-medium text-slate-900">{customer.name}</span>
                              {customer.city ? (
                                <span className="ml-2 text-xs text-slate-500">{customer.city}</span>
                              ) : null}
                            </span>
                            <User className="h-4 w-4 text-slate-300" />
                          </button>
                        ))
                      ) : (
                        <p className="px-4 py-3 text-sm text-slate-500">
                          No match. Use “New customer” to add one.
                        </p>
                      )}
                    </div>
                  ) : null}
                </div>
              )}
            </div>
          </Card>

          {/* Items */}
          <Card>
            <CardHeader
              title="Items"
              description="Search the catalog to add devices with their prices, or add a custom line."
              action={
                <Button size="sm" variant="secondary" type="button" onClick={() => setShowNewProduct(true)}>
                  <Plus className="h-3.5 w-3.5" /> New product
                </Button>
              }
            />
            <div className="border-b border-slate-200 bg-slate-50/70 p-4">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  className="input pl-9"
                  placeholder="Search products (e.g. ThinkPad, printer, charger)…"
                  value={productQuery}
                  onChange={(e) => setProductQuery(e.target.value)}
                />
              </div>
              {productQuery ? (
                <div className="mt-2 max-h-72 overflow-auto rounded-lg border border-slate-200 bg-white shadow-sm">
                  {filteredProducts.length ? (
                    filteredProducts.map((product) => (
                      <button
                        key={product.id}
                        type="button"
                        onClick={() => addProduct(product)}
                        className="flex w-full items-center justify-between gap-3 border-b border-slate-100 px-4 py-2.5 text-left last:border-0 hover:bg-brand-50/50"
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-medium text-slate-900">
                            {product.name}
                          </span>
                          <span className="block text-xs text-slate-500">
                            {[product.brandName, product.categoryName].filter(Boolean).join(" · ")}
                          </span>
                        </span>
                        <span className="shrink-0 text-sm font-semibold tabular-nums text-slate-700">
                          {money(product.price)}
                        </span>
                      </button>
                    ))
                  ) : (
                    <p className="px-4 py-3 text-sm text-slate-500">
                      Nothing found. Add a custom line or create a new product.
                    </p>
                  )}
                </div>
              ) : null}
            </div>

            <div className="divide-y divide-slate-100">
              {lines.map((line, index) => {
                const lineTotal = round2(
                  (Number(line.qty) || 0) *
                    (Number(line.unitPrice) || 0) *
                    (1 - (Number(line.discountPct) || 0) / 100),
                );
                const tier = tierFor(Number(line.qty) || 0, tiers);
                const specsOpen = openSpecs[line.uid] ?? Boolean(line.specsText);

                return (
                  <div key={line.uid} className="p-4">
                    <div className="mb-3 flex items-center justify-between gap-3">
                      <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                        Line {index + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeLine(line.uid)}
                        className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        aria-label="Remove line"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-[1fr_92px_130px_100px_120px]">
                      <div className="sm:col-span-5">
                        <label className="label">Description</label>
                        <Textarea
                          rows={2}
                          value={line.description}
                          onChange={(e) => updateLine(line.uid, { description: e.target.value })}
                          placeholder="Dell 65W Laptop Charger"
                        />
                      </div>

                      <div className="sm:col-span-5">
                        <button
                          type="button"
                          onClick={() => setOpenSpecs((s) => ({ ...s, [line.uid]: !specsOpen }))}
                          className="mb-1.5 inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-slate-500 hover:text-slate-800"
                        >
                          <ChevronDown
                            className={cx("h-3.5 w-3.5 transition", specsOpen ? "" : "-rotate-90")}
                          />
                          Specifications (prints under the description)
                        </button>
                        {specsOpen ? (
                          <Textarea
                            rows={5}
                            value={line.specsText}
                            onChange={(e) =>
                              updateLine(line.uid, { specsText: e.target.value, specsJson: "" })
                            }
                            placeholder={"Processor Intel Core Ultra 5 125U\nMemory 16GB DDR5 RAM\nHard Drive 512 GB SSD"}
                            className="font-mono text-xs"
                          />
                        ) : null}
                      </div>

                      <Field label="Qty">
                        <Input
                          type="number"
                          min={1}
                          value={line.qty}
                          onChange={(e) => changeQty(line.uid, e.target.value)}
                        />
                      </Field>

                      <Field label="Unit price">
                        <Input
                          type="number"
                          min={0}
                          step="0.01"
                          value={line.unitPrice}
                          onChange={(e) => updateLine(line.uid, { unitPrice: e.target.value })}
                        />
                      </Field>

                      <Field label="Disc %">
                        <Input
                          type="number"
                          min={0}
                          max={100}
                          step="0.01"
                          value={line.discountPct}
                          onChange={(e) => changeDiscount(line.uid, e.target.value)}
                        />
                      </Field>

                      <Field label="Line total">
                        <div className="flex h-[38px] items-center justify-end rounded-lg bg-slate-50 px-3 text-sm font-semibold tabular-nums text-slate-900">
                          {money(lineTotal)}
                        </div>
                      </Field>

                      <div className="flex items-end pb-1 sm:col-span-1">
                        {tier ? (
                          <button
                            type="button"
                            onClick={() => useAutoDiscount(line.uid)}
                            className={cx(
                              "w-full rounded-md px-2 py-1 text-[10px] font-semibold leading-tight",
                              line.discountSource === "AUTO"
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-amber-50 text-amber-700 hover:bg-amber-100",
                            )}
                            title={`Bulk tier: ${tier.min}–${tier.max} units = ${tier.pct}%`}
                          >
                            {line.discountSource === "AUTO" ? "Auto" : "Use auto"} {tier.pct}%
                          </button>
                        ) : (
                          <span className="w-full text-center text-[10px] text-slate-400">
                            no tier
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50/60 px-4 py-3">
              <Button type="button" variant="ghost" size="sm" onClick={addCustomLine}>
                <Plus className="h-4 w-4" /> Add custom line
              </Button>
              <div className="text-sm text-slate-600">
                Items net:{" "}
                <span className="font-semibold tabular-nums text-slate-900">
                  {money(totals.itemsNet)}
                </span>
              </div>
            </div>
          </Card>

          {/* Terms */}
          <Card>
            <CardHeader title="Terms & notes" description="These print on the proforma." />
            <div className="grid gap-4 p-4 sm:grid-cols-2">
              <Field label="Delivery terms">
                <Input value={deliveryTerms} onChange={(e) => setDeliveryTerms(e.target.value)} />
              </Field>
              <Field label="Payment terms" hint="One bullet per line.">
                <Textarea
                  rows={3}
                  value={paymentTerms}
                  onChange={(e) => setPaymentTerms(e.target.value)}
                />
              </Field>
              <Field label="Internal note" className="sm:col-span-2" hint="Not printed unless you keep it here.">
                <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
              </Field>
            </div>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-4 lg:sticky lg:top-6 lg:self-start">
          <Card>
            <CardHeader title="Proforma details" />
            <div className="space-y-4 p-4">
              <div className="grid grid-cols-2 gap-3">
                <Field label="Issue date">
                  <Input
                    type="date"
                    value={issueDate}
                    onChange={(e) => changeIssueDate(e.target.value)}
                  />
                </Field>
                <Field label="Valid until">
                  <Input
                    type="date"
                    value={validUntil}
                    onChange={(e) => {
                      setValidUntil(e.target.value);
                      setValidTouched(true);
                    }}
                  />
                </Field>
              </div>

              <div>
                <span className="label">VAT treatment</span>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setVatMode("EXCLUSIVE")}
                    className={cx(
                      "rounded-lg border px-2 py-2 text-xs font-semibold",
                      vatMode === "EXCLUSIVE"
                        ? "border-brand-500 bg-brand-50 text-brand-700"
                        : "border-slate-200 text-slate-600 hover:bg-slate-50",
                    )}
                  >
                    Add {vatRate}% VAT
                  </button>
                  <button
                    type="button"
                    onClick={() => setVatMode("INCLUSIVE")}
                    className={cx(
                      "rounded-lg border px-2 py-2 text-xs font-semibold",
                      vatMode === "INCLUSIVE"
                        ? "border-brand-500 bg-brand-50 text-brand-700"
                        : "border-slate-200 text-slate-600 hover:bg-slate-50",
                    )}
                  >
                    Prices include VAT
                  </button>
                  <button
                    type="button"
                    onClick={() => setVatMode("NONE")}
                    className={cx(
                      "rounded-lg border px-2 py-2 text-xs font-semibold",
                      vatMode === "NONE"
                        ? "border-brand-500 bg-brand-50 text-brand-700"
                        : "border-slate-200 text-slate-600 hover:bg-slate-50",
                    )}
                  >
                    VAT not included
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-[1fr_110px] gap-3">
                <Field label="Extra discount">
                  <Select
                    value={discountType}
                    onChange={(e) =>
                      setDiscountType(e.target.value as "NONE" | "PERCENT" | "AMOUNT")
                    }
                  >
                    <option value="NONE">None</option>
                    <option value="PERCENT">Percent %</option>
                    <option value="AMOUNT">Amount (ETB)</option>
                  </Select>
                </Field>
                <Field label="Value">
                  <Input
                    type="number"
                    min={0}
                    step="0.01"
                    disabled={discountType === "NONE"}
                    value={discountValue}
                    onChange={(e) => setDiscountValue(e.target.value)}
                  />
                </Field>
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader title="Summary" />
            <div className="space-y-2 p-4 text-sm">
              <Row label="Items net" value={money(totals.itemsNet)} />
              {totals.discountTotal > 0 ? (
                <Row label="Discounts" value={`- ${money(totals.discountTotal)}`} />
              ) : null}
              <Row
                label={vatMode === "INCLUSIVE" ? "Subtotal (excl. VAT)" : "Subtotal"}
                value={money(totals.subtotal)}
              />
              {vatMode === "NONE" ? (
                <Row label="VAT" value="Not included" />
              ) : (
                <Row label={`VAT (${vatRate}%)`} value={money(totals.vatAmount)} />
              )}
              <div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-3">
                <span className="text-sm font-semibold text-slate-700">Total</span>
                <span className="text-lg font-bold tabular-nums text-slate-900">
                  ETB {money(totals.total)}
                </span>
              </div>
              <p className="pt-1 text-[11px] leading-relaxed text-slate-500">
                {vatMode === "INCLUSIVE"
                  ? `Prices entered already include ${vatRate}% VAT.`
                  : vatMode === "NONE"
                    ? "VAT is not included in this proforma."
                    : `${vatRate}% VAT is added on top of the entered prices.`}
              </p>
            </div>
            <div className="border-t border-slate-200 p-4">
              <Button type="button" className="w-full" onClick={save} disabled={pending}>
                {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {pending ? "Saving…" : initial.id ? "Save changes" : "Save proforma"}
              </Button>
            </div>
          </Card>
        </div>
      </div>

      {showNewCustomer ? (
        <NewCustomerModal
          onClose={() => setShowNewCustomer(false)}
          onCreated={(customer) => {
            setCustomerList((list) => [customer, ...list]);
            setCustomerId(customer.id);
            setShowNewCustomer(false);
          }}
        />
      ) : null}

      {showNewProduct ? (
        <NewProductModal
          brands={brandList}
          categories={categoryList}
          availableLogos={availableLogos}
          onBrandCreated={(brand) => setBrandList((list) => [...list, brand])}
          onCategoryCreated={(category) => setCategoryList((list) => [...list, category])}
          onClose={() => setShowNewProduct(false)}
          onCreated={(product) => {
            setProductList((list) => [product, ...list]);
            addProduct(product);
            setShowNewProduct(false);
          }}
        />
      ) : null}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-slate-500">{label}</span>
      <span className="font-medium tabular-nums text-slate-800">{value}</span>
    </div>
  );
}

function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/50 p-4 sm:p-8">
      <div className="w-full max-w-lg rounded-xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-4">{children}</div>
      </div>
    </div>
  );
}

function NewCustomerModal({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (customer: BuilderCustomer) => void;
}) {
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [tin, setTin] = useState("");
  const [address, setAddress] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    startTransition(async () => {
      const result = await quickCreateCustomer({ name, city, phone, email, tin, address });
      if (result.ok) {
        onCreated({ id: result.id, name: result.name, city, email, phone });
      } else {
        setError(result.error);
      }
    });
  }

  return (
    <Modal title="New customer" onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        {error ? (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </div>
        ) : null}
        <Field label="Company / customer name" required>
          <Input value={name} onChange={(e) => setName(e.target.value)} autoFocus required />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="City">
            <Input value={city} onChange={(e) => setCity(e.target.value)} placeholder="Addis Ababa" />
          </Field>
          <Field label="TIN">
            <Input value={tin} onChange={(e) => setTin(e.target.value)} />
          </Field>
          <Field label="Phone">
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
          </Field>
          <Field label="Email">
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
        </div>
        <Field label="Address">
          <Input value={address} onChange={(e) => setAddress(e.target.value)} />
        </Field>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Create customer
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function NewProductModal({
  brands,
  categories,
  availableLogos,
  onBrandCreated,
  onCategoryCreated,
  onClose,
  onCreated,
}: {
  brands: BuilderOption[];
  categories: BuilderOption[];
  availableLogos: string[];
  onBrandCreated: (brand: BuilderOption) => void;
  onCategoryCreated: (category: BuilderOption) => void;
  onClose: () => void;
  onCreated: (product: BuilderProduct) => void;
}) {
  const [name, setName] = useState("");
  const [brandId, setBrandId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [price, setPrice] = useState("");
  const [specsText, setSpecsText] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  const [addingBrand, setAddingBrand] = useState(false);
  const [newBrandName, setNewBrandName] = useState("");
  const [newBrandLogo, setNewBrandLogo] = useState("");
  const [brandError, setBrandError] = useState("");
  const [brandPending, startBrandTransition] = useTransition();

  const [addingCategory, setAddingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [categoryError, setCategoryError] = useState("");
  const [categoryPending, startCategoryTransition] = useTransition();

  function createBrand() {
    setBrandError("");
    startBrandTransition(async () => {
      const res = await quickCreateBrand({ name: newBrandName, logoPath: newBrandLogo });
      if (res.ok) {
        onBrandCreated({ id: res.brand.id, name: res.brand.name });
        setBrandId(res.brand.id);
        setNewBrandName("");
        setNewBrandLogo("");
        setAddingBrand(false);
      } else {
        setBrandError(res.error);
      }
    });
  }

  function createCategory() {
    setCategoryError("");
    startCategoryTransition(async () => {
      const res = await quickCreateCategory({ name: newCategoryName });
      if (res.ok) {
        onCategoryCreated({ id: res.category.id, name: res.category.name });
        setCategoryId(res.category.id);
        setNewCategoryName("");
        setAddingCategory(false);
      } else {
        setCategoryError(res.error);
      }
    });
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    startTransition(async () => {
      const result = await quickCreateProduct({ name, brandId, categoryId, price, specsText });
      if (result.ok) {
        onCreated({
          id: result.product.id,
          name: result.product.name,
          brandName: result.product.brandName,
          categoryName: categories.find((c) => c.id === categoryId)?.name ?? "",
          price: result.product.price,
          specsText: result.product.specsText,
        });
      } else {
        setError(result.error);
      }
    });
  }

  return (
    <Modal title="New product" onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        {error ? (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </div>
        ) : null}
        <Field label="Product name" required>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
            required
            placeholder="HP LaserJet Pro M404dn"
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Brand
              </label>
              <button
                type="button"
                onClick={() => {
                  setAddingBrand((v) => !v);
                  setBrandError("");
                }}
                className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-brand-600 hover:underline"
              >
                <Plus className="h-3 w-3" /> {addingBrand ? "Close" : "New"}
              </button>
            </div>
            <Select value={brandId} onChange={(e) => setBrandId(e.target.value)}>
              <option value="">—</option>
              {brands.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Category
              </label>
              <button
                type="button"
                onClick={() => {
                  setAddingCategory((v) => !v);
                  setCategoryError("");
                }}
                className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-brand-600 hover:underline"
              >
                <Plus className="h-3 w-3" /> {addingCategory ? "Close" : "New"}
              </button>
            </div>
            <Select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
              <option value="">—</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </div>
        </div>
        {addingBrand ? (
          <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
            <p className="text-xs font-semibold text-slate-700">Add brand</p>
            {brandError ? <p className="text-xs text-red-600">{brandError}</p> : null}
            <Input
              value={newBrandName}
              onChange={(e) => setNewBrandName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  createBrand();
                }
              }}
              placeholder="Brand name (e.g. Samsung)"
              className="py-1.5 text-xs"
            />
            <BrandLogoField
              availableLogos={availableLogos}
              value={newBrandLogo}
              onChange={setNewBrandLogo}
              compact
            />
            <Button type="button" size="sm" onClick={createBrand} disabled={brandPending}>
              {brandPending ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
              Save brand
            </Button>
          </div>
        ) : null}
        {addingCategory ? (
          <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
            <p className="text-xs font-semibold text-slate-700">Add category</p>
            {categoryError ? <p className="text-xs text-red-600">{categoryError}</p> : null}
            <div className="flex gap-2">
              <Input
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    createCategory();
                  }
                }}
                placeholder="Category name (e.g. Printers)"
                className="py-1.5 text-xs"
              />
              <Button type="button" size="sm" onClick={createCategory} disabled={categoryPending}>
                {categoryPending ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
                Add
              </Button>
            </div>
          </div>
        ) : null}
        <Field label="Unit price (ETB)" required>
          <Input
            type="number"
            min={0}
            step="0.01"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            required
          />
        </Field>
        <Field label="Specifications" hint="One per line. Prints under the description.">
          <Textarea
            rows={4}
            value={specsText}
            onChange={(e) => setSpecsText(e.target.value)}
            className="font-mono text-xs"
          />
        </Field>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            <Package className="h-4 w-4" /> Create & add
          </Button>
        </div>
      </form>
    </Modal>
  );
}
