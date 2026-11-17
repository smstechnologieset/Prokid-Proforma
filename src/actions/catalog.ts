"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireStaff, getSessionUser, requireAdmin } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { parseMoneyInput } from "@/lib/money";
import { parseSpecs, renderSpecs } from "@/lib/specs";

export type QuickProductResult =
  | {
      ok: true;
      product: {
        id: string;
        name: string;
        price: number;
        specsText: string;
        specsJson: string;
        brandName: string;
      };
    }
  | { ok: false; error: string };

export async function quickCreateProduct(input: {
  name: string;
  brandId?: string;
  categoryId?: string;
  sku?: string;
  price: string | number;
  specs?: Record<string, string>;
  specsText?: string;
  notes?: string;
}): Promise<QuickProductResult> {
  const user = await getSessionUser();
  if (!user || user.role === "CLIENT") return { ok: false, error: "Not authorised." };
  if (!input.name?.trim()) return { ok: false, error: "Product name is required." };

  const specs = input.specs ?? {};
  const specsJson = Object.keys(specs).length ? JSON.stringify(specs) : null;
  const specsText = input.specsText?.trim() || renderSpecs(specs);

  const product = await prisma.product.create({
    data: {
      name: input.name.trim(),
      sku: input.sku?.trim() || null,
      brandId: input.brandId || null,
      categoryId: input.categoryId || null,
      price: parseMoneyInput(input.price),
      specsJson,
      specsText,
      notes: input.notes?.trim() || null,
    },
    include: { brand: true },
  });

  await logActivity({
    actorId: user.id,
    actorName: user.name,
    entityType: "PRODUCT",
    entityId: product.id,
    action: "CREATED",
    detail: product.name,
  });

  revalidatePath("/catalog");
  return {
    ok: true,
    product: {
      id: product.id,
      name: product.name,
      price: Number(product.price),
      specsText,
      specsJson: specsJson ?? "",
      brandName: product.brand?.name ?? "",
    },
  };
}

function readSpecs(form: FormData) {
  const specs: Record<string, string> = {};
  for (const [key, value] of form.entries()) {
    if (key.startsWith("spec.") && typeof value === "string" && value.trim()) {
      specs[key.slice(5)] = value.trim();
    }
  }
  return specs;
}

export async function createProductAction(_prev: unknown, formData: FormData) {
  const user = await requireStaff();
  const name = String(formData.get("name") || "").trim();
  if (!name) return { error: "Product name is required." };

  const specs = readSpecs(formData);
  const product = await prisma.product.create({
    data: {
      name,
      sku: String(formData.get("sku") || "").trim() || null,
      brandId: String(formData.get("brandId") || "") || null,
      categoryId: String(formData.get("categoryId") || "") || null,
      price: parseMoneyInput(String(formData.get("price") || "0")),
      specsJson: JSON.stringify(specs),
      specsText: renderSpecs(specs),
      notes: String(formData.get("notes") || "").trim() || null,
      active: formData.get("active") === "on",
    },
  });

  await logActivity({
    actorId: user.id,
    actorName: user.name,
    entityType: "PRODUCT",
    entityId: product.id,
    action: "CREATED",
    detail: product.name,
  });

  revalidatePath("/catalog");
  redirect("/catalog");
}

export async function updateProductAction(_prev: unknown, formData: FormData) {
  const user = await requireStaff();
  const id = String(formData.get("id") || "");
  const name = String(formData.get("name") || "").trim();
  if (!name) return { error: "Product name is required." };

  const specs = readSpecs(formData);
  await prisma.product.update({
    where: { id },
    data: {
      name,
      sku: String(formData.get("sku") || "").trim() || null,
      brandId: String(formData.get("brandId") || "") || null,
      categoryId: String(formData.get("categoryId") || "") || null,
      price: parseMoneyInput(String(formData.get("price") || "0")),
      specsJson: JSON.stringify(specs),
      specsText: renderSpecs(specs),
      notes: String(formData.get("notes") || "").trim() || null,
      active: formData.get("active") === "on",
    },
  });

  await logActivity({
    actorId: user.id,
    actorName: user.name,
    entityType: "PRODUCT",
    entityId: id,
    action: "UPDATED",
    detail: name,
  });

  revalidatePath("/catalog");
  revalidatePath(`/catalog/${id}`);
  redirect("/catalog");
}

export async function toggleProductActiveAction(formData: FormData) {
  const user = await requireStaff();
  const id = String(formData.get("id") || "");
  const product = await prisma.product.findUnique({ where: { id } });
  if (!product) return;

  await prisma.product.update({ where: { id }, data: { active: !product.active } });
  await logActivity({
    actorId: user.id,
    actorName: user.name,
    entityType: "PRODUCT",
    entityId: id,
    action: product.active ? "ARCHIVED" : "RESTORED",
    detail: product.name,
  });
  revalidatePath("/catalog");
}

export async function deleteMockProductsAction() {
  const user = await requireAdmin();
  const result = await prisma.product.deleteMany({ where: { isMock: true } });
  await logActivity({
    actorId: user.id,
    actorName: user.name,
    entityType: "PRODUCT",
    entityId: "mock",
    action: "MOCK_PRODUCTS_REMOVED",
    detail: `${result.count} products`,
  });
  revalidatePath("/catalog");
  return { success: `${result.count} sample products removed.` };
}

/** Minimal CSV import: name,brand,category,price,sku,description */
export async function importProductsCsvAction(_prev: unknown, formData: FormData) {
  const user = await requireStaff();
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { error: "Choose a CSV file to import." };
  }
  if (file.size > 2 * 1024 * 1024) return { error: "File is too large (max 2 MB)." };

  const text = (await file.text()).replace(/^\uFEFF/, "");
  const lines = text.split(/\r?\n/).filter((line) => line.trim());
  if (lines.length < 2) return { error: "The CSV file has no data rows." };

  const header = lines[0].split(",").map((h) => h.trim().toLowerCase());
  const idx = (name: string) => header.indexOf(name);
  if (idx("name") === -1) return { error: "CSV needs a 'name' column." };

  let created = 0;
  let skipped = 0;

  for (const line of lines.slice(1)) {
    const cells = line.split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
    const name = cells[idx("name")];
    if (!name) {
      skipped++;
      continue;
    }

    const brandName = idx("brand") >= 0 ? cells[idx("brand")] : "";
    const categoryName = idx("category") >= 0 ? cells[idx("category")] : "";
    const price = idx("price") >= 0 ? parseMoneyInput(cells[idx("price")]) : 0;
    const sku = idx("sku") >= 0 ? cells[idx("sku")] : "";
    const description = idx("description") >= 0 ? cells[idx("description")] : "";

    let brandId: string | null = null;
    if (brandName) {
      const slug = brandName.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      const brand = await prisma.brand.upsert({
        where: { slug },
        update: {},
        create: { name: brandName, slug },
      });
      brandId = brand.id;
    }

    let categoryId: string | null = null;
    if (categoryName) {
      const slug = categoryName.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      const category = await prisma.category.upsert({
        where: { slug },
        update: {},
        create: { name: categoryName, slug },
      });
      categoryId = category.id;
    }

    const existing = sku ? await prisma.product.findUnique({ where: { sku } }) : null;
    if (existing) {
      await prisma.product.update({
        where: { id: existing.id },
        data: {
          name,
          brandId,
          categoryId,
          price,
          specsText: description || existing.specsText,
        },
      });
      skipped++;
    } else {
      await prisma.product.create({
        data: {
          name,
          sku: sku || null,
          brandId,
          categoryId,
          price,
          specsText: description || null,
          specsJson: JSON.stringify(description ? { other: description } : {}),
        },
      });
      created++;
    }
  }

  await logActivity({
    actorId: user.id,
    actorName: user.name,
    entityType: "PRODUCT",
    entityId: "import",
    action: "CSV_IMPORTED",
    detail: `${created} created, ${skipped} updated/skipped`,
  });

  revalidatePath("/catalog");
  return { success: `Import finished: ${created} new products, ${skipped} updated or skipped.` };
}
