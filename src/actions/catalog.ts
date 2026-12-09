"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireStaff, getSessionUser, requireAdmin } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { parseMoneyInput } from "@/lib/money";
import { renderSpecs } from "@/lib/specs";
import { normalizeLogoPath, slugify } from "@/lib/brands";
import { getSettings, setSetting, settingJson } from "@/lib/settings";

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

function revalidateCatalogPaths() {
  revalidatePath("/catalog");
  revalidatePath("/catalog/new");
  revalidatePath("/catalog/manage");
  revalidatePath("/proformas/new");
  revalidatePath("/settings");
}

export async function deleteProductAction(
  id: string,
): Promise<{ ok: true; success: string } | { ok: false; error: string }> {
  const user = await getSessionUser();
  if (!user || user.role === "CLIENT") return { ok: false, error: "Not authorised." };
  if (!id) return { ok: false, error: "Product not found." };

  const product = await prisma.product.findUnique({ where: { id }, select: { id: true, name: true } });
  if (!product) return { ok: false, error: "Product not found." };

  await prisma.$transaction(async (tx) => {
    await tx.proformaItem.updateMany({ where: { productId: id }, data: { productId: null } });
    await tx.product.delete({ where: { id } });
  });

  await logActivity({
    actorId: user.id,
    actorName: user.name,
    entityType: "PRODUCT",
    entityId: id,
    action: "DELETED",
    detail: product.name,
  });

  revalidateCatalogPaths();
  revalidatePath(`/catalog/${id}`);
  return { ok: true, success: `${product.name} was deleted.` };
}

async function nextUniqueBrandSlug(baseName: string, excludeId?: string) {
  const base = slugify(baseName, "brand");
  const existing = await prisma.brand.findMany({
    where: excludeId ? { id: { not: excludeId } } : undefined,
    select: { slug: true },
  });
  const used = new Set(existing.map((row) => row.slug));
  if (!used.has(base)) return base;
  let i = 2;
  while (used.has(`${base}-${i}`)) i++;
  return `${base}-${i}`;
}

async function nextUniqueCategorySlug(baseName: string, excludeId?: string) {
  const base = slugify(baseName, "category");
  const existing = await prisma.category.findMany({
    where: excludeId ? { id: { not: excludeId } } : undefined,
    select: { slug: true },
  });
  const used = new Set(existing.map((row) => row.slug));
  if (!used.has(base)) return base;
  let i = 2;
  while (used.has(`${base}-${i}`)) i++;
  return `${base}-${i}`;
}

export type QuickBrandResult =
  | { ok: true; brand: { id: string; name: string; slug: string; logoPath: string | null; sortOrder: number } }
  | { ok: false; error: string };

export async function quickCreateBrand(input: {
  name: string;
  logoPath?: string;
  sortOrder?: number;
}): Promise<QuickBrandResult> {
  const user = await getSessionUser();
  if (!user || user.role === "CLIENT") return { ok: false, error: "Not authorised." };

  const name = (input.name || "").trim();
  if (!name) return { ok: false, error: "Brand name is required." };

  const allBrands = await prisma.brand.findMany({ select: { id: true, name: true, sortOrder: true } });
  if (allBrands.some((b) => b.name.toLowerCase() === name.toLowerCase())) {
    return { ok: false, error: `Brand "${name}" already exists.` };
  }

  const slug = await nextUniqueBrandSlug(name);
  const logoPath = normalizeLogoPath(input.logoPath);
  const maxOrder = allBrands.reduce((m, b) => Math.max(m, b.sortOrder), -1);
  const sortOrder =
    typeof input.sortOrder === "number" && Number.isFinite(input.sortOrder)
      ? input.sortOrder
      : maxOrder + 1;

  const brand = await prisma.brand.create({
    data: { name, slug, logoPath, sortOrder },
    select: { id: true, name: true, slug: true, logoPath: true, sortOrder: true },
  });

  await logActivity({
    actorId: user.id,
    actorName: user.name,
    entityType: "BRAND",
    entityId: brand.id,
    action: "CREATED",
    detail: brand.name,
  });

  revalidateCatalogPaths();
  return { ok: true, brand };
}

export async function createBrandAction(_prev: unknown, formData: FormData) {
  await requireStaff();
  const sortRaw = String(formData.get("sortOrder") || "").trim();
  const sortOrder = sortRaw ? parseInt(sortRaw, 10) : undefined;
  const result = await quickCreateBrand({
    name: String(formData.get("name") || ""),
    logoPath: String(formData.get("logoPath") || ""),
    sortOrder: Number.isFinite(sortOrder) ? sortOrder : undefined,
  });
  if (!result.ok) return { error: result.error };
  return { success: `Brand "${result.brand.name}" added.` };
}

export async function updateBrandAction(_prev: unknown, formData: FormData) {
  const user = await requireStaff();
  const id = String(formData.get("id") || "");
  const name = String(formData.get("name") || "").trim();
  if (!id || !name) return { error: "Brand name is required." };

  const existing = await prisma.brand.findUnique({ where: { id } });
  if (!existing) return { error: "Brand not found." };

  const duplicate = (
    await prisma.brand.findMany({ where: { id: { not: id } }, select: { name: true } })
  ).some((b) => b.name.toLowerCase() === name.toLowerCase());
  if (duplicate) return { error: `Another brand named "${name}" already exists.` };

  const sortRaw = String(formData.get("sortOrder") || "").trim();
  const sortOrder = sortRaw ? parseInt(sortRaw, 10) : existing.sortOrder;
  const logoPath = normalizeLogoPath(String(formData.get("logoPath") || ""));

  await prisma.brand.update({
    where: { id },
    data: {
      name,
      logoPath,
      sortOrder: Number.isFinite(sortOrder) ? sortOrder : existing.sortOrder,
    },
  });

  await logActivity({
    actorId: user.id,
    actorName: user.name,
    entityType: "BRAND",
    entityId: id,
    action: "UPDATED",
    detail: name,
  });

  revalidateCatalogPaths();
  return { success: `Brand "${name}" updated.` };
}

export async function deleteBrandAction(
  id: string,
): Promise<{ ok: true; success: string } | { ok: false; error: string }> {
  const user = await getSessionUser();
  if (!user || user.role === "CLIENT") return { ok: false, error: "Not authorised." };

  const brand = await prisma.brand.findUnique({ where: { id } });
  if (!brand) return { ok: false, error: "Brand not found." };

  await prisma.$transaction(async (tx) => {
    await tx.product.updateMany({ where: { brandId: id }, data: { brandId: null } });
    await tx.brand.delete({ where: { id } });
  });

  const settings = await getSettings();
  const strip = settingJson<string[]>(settings, "brand.strip", []);
  if (strip.includes(brand.slug)) {
    await setSetting(
      "brand.strip",
      JSON.stringify(strip.filter((slug) => slug !== brand.slug)),
    );
  }

  await logActivity({
    actorId: user.id,
    actorName: user.name,
    entityType: "BRAND",
    entityId: id,
    action: "DELETED",
    detail: brand.name,
  });

  revalidateCatalogPaths();
  return { ok: true, success: `Brand "${brand.name}" deleted.` };
}

export type QuickCategoryResult =
  | { ok: true; category: { id: string; name: string; slug: string; sortOrder: number } }
  | { ok: false; error: string };

export async function quickCreateCategory(input: {
  name: string;
  sortOrder?: number;
}): Promise<QuickCategoryResult> {
  const user = await getSessionUser();
  if (!user || user.role === "CLIENT") return { ok: false, error: "Not authorised." };

  const name = (input.name || "").trim();
  if (!name) return { ok: false, error: "Category name is required." };

  const allCategories = await prisma.category.findMany({
    select: { id: true, name: true, sortOrder: true },
  });
  if (allCategories.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
    return { ok: false, error: `Category "${name}" already exists.` };
  }

  const slug = await nextUniqueCategorySlug(name);
  const maxOrder = allCategories.reduce((m, c) => Math.max(m, c.sortOrder), -1);
  const sortOrder =
    typeof input.sortOrder === "number" && Number.isFinite(input.sortOrder)
      ? input.sortOrder
      : maxOrder + 1;

  const category = await prisma.category.create({
    data: { name, slug, sortOrder },
    select: { id: true, name: true, slug: true, sortOrder: true },
  });

  await logActivity({
    actorId: user.id,
    actorName: user.name,
    entityType: "CATEGORY",
    entityId: category.id,
    action: "CREATED",
    detail: category.name,
  });

  revalidateCatalogPaths();
  return { ok: true, category };
}

export async function createCategoryAction(_prev: unknown, formData: FormData) {
  await requireStaff();
  const sortRaw = String(formData.get("sortOrder") || "").trim();
  const sortOrder = sortRaw ? parseInt(sortRaw, 10) : undefined;
  const result = await quickCreateCategory({
    name: String(formData.get("name") || ""),
    sortOrder: Number.isFinite(sortOrder) ? sortOrder : undefined,
  });
  if (!result.ok) return { error: result.error };
  return { success: `Category "${result.category.name}" added.` };
}

export async function updateCategoryAction(_prev: unknown, formData: FormData) {
  const user = await requireStaff();
  const id = String(formData.get("id") || "");
  const name = String(formData.get("name") || "").trim();
  if (!id || !name) return { error: "Category name is required." };

  const existing = await prisma.category.findUnique({ where: { id } });
  if (!existing) return { error: "Category not found." };

  const duplicate = (
    await prisma.category.findMany({ where: { id: { not: id } }, select: { name: true } })
  ).some((c) => c.name.toLowerCase() === name.toLowerCase());
  if (duplicate) return { error: `Another category named "${name}" already exists.` };

  const sortRaw = String(formData.get("sortOrder") || "").trim();
  const sortOrder = sortRaw ? parseInt(sortRaw, 10) : existing.sortOrder;

  await prisma.category.update({
    where: { id },
    data: {
      name,
      sortOrder: Number.isFinite(sortOrder) ? sortOrder : existing.sortOrder,
    },
  });

  await logActivity({
    actorId: user.id,
    actorName: user.name,
    entityType: "CATEGORY",
    entityId: id,
    action: "UPDATED",
    detail: name,
  });

  revalidateCatalogPaths();
  return { success: `Category "${name}" updated.` };
}

export async function deleteCategoryAction(
  id: string,
): Promise<{ ok: true; success: string } | { ok: false; error: string }> {
  const user = await getSessionUser();
  if (!user || user.role === "CLIENT") return { ok: false, error: "Not authorised." };

  const category = await prisma.category.findUnique({ where: { id } });
  if (!category) return { ok: false, error: "Category not found." };

  await prisma.$transaction(async (tx) => {
    await tx.product.updateMany({ where: { categoryId: id }, data: { categoryId: null } });
    await tx.category.delete({ where: { id } });
  });

  await logActivity({
    actorId: user.id,
    actorName: user.name,
    entityType: "CATEGORY",
    entityId: id,
    action: "DELETED",
    detail: category.name,
  });

  revalidateCatalogPaths();
  return { ok: true, success: `Category "${category.name}" deleted.` };
}
