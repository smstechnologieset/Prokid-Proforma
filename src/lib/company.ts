import type { SettingsMap } from "./settings";

export type CompanyInfo = {
  name: string;
  legalName: string;
  tagline: string;
  vatNumber: string;
  tin: string;
  address1: string;
  address2: string;
  phone1: string;
  phone2: string;
  fax: string;
  email: string;
  website: string;
  bankName: string;
  bankAccountName: string;
  bankAccount: string;
  signatureName: string;
  signatureTitle: string;
  logoPath: string;
};

export type CustomerInfo = {
  name: string;
  tin: string;
  city: string;
  address: string;
  phone: string;
  email: string;
};

export function companyFromSettings(settings: SettingsMap): CompanyInfo {
  return {
    name: settings["company.name"] || "ProKidTek Computer Technology",
    legalName: settings["company.legalName"] || "PRO KID TEK Computer Technology",
    tagline: settings["company.tagline"] || "",
    vatNumber: settings["company.vatNumber"] || "",
    tin: settings["company.tin"] || "",
    address1: settings["company.address1"] || "",
    address2: settings["company.address2"] || "",
    phone1: settings["company.phone1"] || "",
    phone2: settings["company.phone2"] || "",
    fax: settings["company.fax"] || "",
    email: settings["company.email"] || "",
    website: settings["company.website"] || "",
    bankName: settings["company.bankName"] || "",
    bankAccountName: settings["company.bankAccountName"] || "",
    bankAccount: settings["company.bankAccount"] || "",
    signatureName: settings["company.signatureName"] || "",
    signatureTitle: settings["company.signatureTitle"] || "",
    logoPath: settings["company.logoPath"] || "/prokidtek-logo.png",
  };
}

export function customerSnapshot(customer: {
  name: string;
  tin?: string | null;
  city?: string | null;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
}): CustomerInfo {
  return {
    name: customer.name,
    tin: customer.tin || "",
    city: customer.city || "",
    address: customer.address || "",
    phone: customer.phone || "",
    email: customer.email || "",
  };
}

export function parseCompanySnapshot(json: string | null, fallback: CompanyInfo): CompanyInfo {
  if (!json) return fallback;
  try {
    return { ...fallback, ...(JSON.parse(json) as Partial<CompanyInfo>) };
  } catch {
    return fallback;
  }
}

export function parseCustomerSnapshot(json: string | null, fallback: CustomerInfo): CustomerInfo {
  if (!json) return fallback;
  try {
    return { ...fallback, ...(JSON.parse(json) as Partial<CustomerInfo>) };
  } catch {
    return fallback;
  }
}
