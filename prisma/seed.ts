import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

// Keep Prisma's engine thread count low on shared cPanel accounts.
process.env.TOKIO_WORKER_THREADS ??= "2";

const prisma = new PrismaClient();

const DEFAULT_SETTINGS: Record<string, string> = {
  "company.name": "ProKidTek Computer Technology",
  "company.legalName": "PRO KID TEK Computer Technology",
  "company.tagline": "One - Stop Solution for all your computer Needs!",
  "company.vatNumber": "18302",
  "company.tin": "0000277407",
  "company.address1": "No. 1 Bole Road Aberus Complex Build Opposite to Dembel City Center",
  "company.address2": "No. 2 Bole Road Friendship Build.",
  "company.phone1": "251-011-554-08 57 / 58 / 59",
  "company.phone2": "251-011-663 88 88",
  "company.fax": "251-011-554 08 62",
  "company.email": "prokidtek1@gmail.com",
  "company.website": "prokidtek.com",
  "company.bankName": "Commercial Bank of Ethiopia",
  "company.bankAccountName": "PRO KID TEK Computer Technology",
  "company.bankAccount": "1000007240108",
  "company.signatureName": "Kidist Tekeste",
  "company.signatureTitle": "Managing Director",
  "company.logoPath": "/prokidtek-logo.png",

  "numbering.prefix": "PRO-KID/",
  "numbering.next": "91981",

  "vat.rate": "15",

  "proforma.validityDays": "30",
  "proforma.deliveryTerms": "Delivery:- one week after official Purchase order",
  "proforma.paymentTerms":
    "For Bank Transfer : PRO KID TEK Computer Technology.\nFor CHECK:-PRO-KID TEK Computer Technology.",

  "discount.tiers": JSON.stringify([
    { min: 10, max: 50, pct: 10 },
    { min: 51, max: 100, pct: 20 },
  ]),

  "brand.strip": JSON.stringify(["acer", "canon", "hp", "intel", "lenovo", "sony", "dell"]),

  "po.reasons": JSON.stringify([
    "Price too high",
    "Chose a competitor",
    "Budget not approved",
    "No response from client",
    "Project cancelled",
    "Specification changed",
    "Other",
  ]),

  "reminder.days": "7",

  "po.email": "prokidtek1@gmail.com",
  "po.phones": "+251-011-554-08-57\n+251-902-89 99 89\n+251-911-20 06 62",

  "email.subjectTemplate": "Proforma {{ref}} from ProKidTek Computer Technology",
  "email.bodyTemplate":
    "Dear {{contact}},\n\nPlease find the attached proforma {{ref}} dated {{date}}.\n\nYou can also view it in your client portal: {{portalUrl}}\n\nThis proforma is valid until {{validUntil}}.\n\nThank you for your business.\n\nBest Regards,\n{{signatureName}}\n{{signatureTitle}}\nProKidTek Computer Technology",
};

const BRANDS = [
  { name: "Acer", slug: "acer" },
  { name: "Canon", slug: "canon" },
  { name: "HP", slug: "hp" },
  { name: "Intel", slug: "intel" },
  { name: "Lenovo", slug: "lenovo" },
  { name: "Sony", slug: "sony" },
  { name: "Dell", slug: "dell" },
  { name: "ASUS", slug: "asus" },
  { name: "Apple", slug: "apple" },
  { name: "Cisco", slug: "cisco" },
  { name: "Netgear", slug: "netgear" },
];

const LOGO_SLUGS = new Set(["acer", "canon", "hp", "intel", "lenovo", "sony", "dell"]);

const CATEGORIES = [
  "Laptops",
  "Desktops",
  "Network Devices",
  "Audio Equipment",
  "Accessories",
  "Stationery",
];

function specsText(specs: Record<string, string | undefined>) {
  return Object.entries(specs)
    .filter(([, v]) => v && v.trim())
    .map(([k, v]) => `${k} ${v}`)
    .join("\n");
}

const MOCK_PRODUCTS = [
  {
    sku: "MOCK-LEN-T14G5",
    name: "Lenovo ThinkPad T14 Gen 5 (Intel Core Ultra 5)",
    brand: "lenovo",
    category: "Laptops",
    price: "24000.00",
    specs: {
      Processor: "Intel Core Ultra 5 125U (12 cores)",
      Memory: "16GB DDR5 RAM",
      "Hard Drive": "512 GB SSD",
      Graphics: "Integrated Intel Graphics",
      Display: '14" WUXGA (1920x1200) IPS',
      "Operating System": "Windows 11 Pro 64 bit (Licensed)",
      "Wireless Type": "802.11ax, Bluetooth 5.1",
      "Number of USB 3.0 Ports": "2",
      "Item Weight": "5.09 pounds",
      "Product Dimensions": "12.51 x 8.93 x 0.7 inches",
      Color: "Black",
      Warranty: "Two Years Warranty",
      "Caring Case": "Included",
    },
  },
  {
    sku: "MOCK-DELL-65W",
    name: "Dell 65W Laptop Charger",
    brand: "dell",
    category: "Accessories",
    price: "10500.00",
    specs: {
      Output: "5V = 3A / 15W, 9V = 3A / 27W, 15V = 3A / 45W, 20V = 3.25A / 65W",
      Input: "100-240V 17A 50-60Hz",
      Type: "Laptop Charger",
    },
  },
  {
    sku: "MOCK-HP-M404",
    name: "HP LaserJet Pro M404dn Monochrome Printer",
    brand: "hp",
    category: "Accessories",
    price: "42500.00",
    specs: {
      "Print Technology": "Laser",
      "Print Speed": "Up to 40 ppm",
      "Duplex Printing": "Automatic",
      Connectivity: "Ethernet, USB 2.0",
      "Paper Capacity": "350 sheets",
      Warranty: "One Year Warranty",
    },
  },
  {
    sku: "MOCK-CISCO-C1000",
    name: "Cisco Catalyst 1000 24-Port Gigabit Switch",
    brand: "cisco",
    category: "Network Devices",
    price: "58000.00",
    specs: {
      Ports: "24 x Gigabit Ethernet",
      Uplinks: "4 x SFP",
      Switching: "Layer 2 managed",
      "Forwarding Bandwidth": "56 Gbps",
      Mounting: "Rack-mountable 1U",
      Warranty: "Limited Lifetime Warranty",
    },
  },
  {
    sku: "MOCK-LEN-M27",
    name: 'Lenovo 27" LCD Monitor',
    brand: "lenovo",
    category: "Accessories",
    price: "69700.00",
    specs: {
      Screen: '27" IPS, 1920 x 1080',
      Ports: "HDMI, DisplayPort, power cable",
      Refresh: "75 Hz",
      Warranty: "Three Years Warranty",
    },
  },
];

async function main() {
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    await prisma.setting.upsert({ where: { key }, update: {}, create: { key, value } });
  }

  const adminEmail = (process.env.ADMIN_EMAIL || "admin@prokidtek.com").toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || "Admin@1234";
  const existingAdmin = await prisma.user.findUnique({ where: { email: adminEmail } });

  if (!existingAdmin) {
    await prisma.user.create({
      data: {
        name: process.env.ADMIN_NAME || "System Administrator",
        email: adminEmail,
        passwordHash: await bcrypt.hash(adminPassword, 10),
        role: "ADMIN",
      },
    });
    console.log(`Created admin ${adminEmail}`);
  } else {
    console.log(`Admin ${adminEmail} already exists`);
  }

  for (const [i, brand] of BRANDS.entries()) {
    await prisma.brand.upsert({
      where: { slug: brand.slug },
      update: {},
      create: {
        name: brand.name,
        slug: brand.slug,
        sortOrder: i,
        logoPath: LOGO_SLUGS.has(brand.slug) ? `/brands/${brand.slug}.png` : null,
      },
    });
  }

  for (const [i, name] of CATEGORIES.entries()) {
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    await prisma.category.upsert({
      where: { slug },
      update: {},
      create: { name, slug, sortOrder: i },
    });
  }

  for (const item of MOCK_PRODUCTS) {
    const brand = await prisma.brand.findUnique({ where: { slug: item.brand } });
    const category = await prisma.category.findUnique({
      where: { slug: item.category.toLowerCase().replace(/[^a-z0-9]+/g, "-") },
    });
    await prisma.product.upsert({
      where: { sku: item.sku },
      update: {},
      create: {
        sku: item.sku,
        name: item.name,
        brandId: brand?.id,
        categoryId: category?.id,
        price: item.price,
        specsJson: JSON.stringify(item.specs),
        specsText: specsText(item.specs),
        isMock: true,
      },
    });
  }

  console.log("Seed complete.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
