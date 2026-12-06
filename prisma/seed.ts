import {
  Currency,
  DocumentType,
  InvitationStatus,
  NotificationType,
  PaymentMethod,
  PaymentStatus,
  PrismaClient,
  PurchaseOrderStatus,
  Role,
  SalesOrderStatus,
  ShipmentStatus,
  StockMovementType,
  TransactionStatus,
  TransactionType,
} from "@prisma/client";
import crypto from "crypto";
import config from "../src/app/config";
import { auth } from "../src/app/config/auth";
import { toPrismaDecimal } from "../src/shared/helpers/decimal.helper";

const prisma = new PrismaClient();

function daysAgo(days: number): Date {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000);
}

function daysFromNow(days: number): Date {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}

async function ensureSeedUser(params: {
  name: string;
  email: string;
  password: string;
  phone?: string;
  preferredLanguage?: string;
  preferredTheme?: string;
}) {
  const existing = await prisma.user.findUnique({ where: { email: params.email } });
  if (existing) return existing;

  await auth.api.signUpEmail({
    body: {
      name: params.name,
      email: params.email,
      password: params.password,
      preferredLanguage: params.preferredLanguage ?? "en",
    },
  });

  const created = await prisma.user.findUnique({ where: { email: params.email } });
  if (!created) throw new Error(`Failed to seed user ${params.email}`);

  return prisma.user.update({
    where: { id: created.id },
    data: {
      emailVerified: true,
      phone: params.phone ?? null,
      preferredTheme: params.preferredTheme ?? "system",
    },
  });
}

async function seed() {
  console.log("Seeding Tradora database with >= 10 records per table...");

  // ==========================================
  // 1. USERS (10) & ACCOUNTS (10)
  // ==========================================
  const userSpecs = [
    {
      name: "Samio Hasan",
      email: config.SUPER_ADMIN_EMAIL || "owner@tradora.app",
      password: config.SUPER_ADMIN_PASSWORD || "Tradora@123",
      phone: "+8801711000001",
      preferredLanguage: "en",
    },
    {
      name: "Nadia Rahman",
      email: "manager@tradora.app",
      password: "Manager@123",
      phone: "+8801711000002",
      preferredLanguage: "bn",
    },
    {
      name: "Tariq Ahmed",
      email: "admin@tradora.app",
      password: "Password@123",
      phone: "+8801711000003",
      preferredLanguage: "en",
    },
    {
      name: "Farhana Chowdhury",
      email: "staff1@tradora.app",
      password: "Password@123",
      phone: "+8801811000004",
      preferredLanguage: "bn",
    },
    {
      name: "Rafiqul Islam",
      email: "warehouse.bd@tradora.app",
      password: "Password@123",
      phone: "+8801911000005",
      preferredLanguage: "bn",
    },
    {
      name: "Mehnaz Karim",
      email: "finance.bd@tradora.app",
      password: "Password@123",
      phone: "+8801611000006",
      preferredLanguage: "en",
    },
    {
      name: "Daniel Carter",
      email: "ops.us@tradora.app",
      password: "Password@123",
      phone: "+13105550107",
      preferredLanguage: "en",
    },
    {
      name: "Elena Rostova",
      email: "procurement.us@tradora.app",
      password: "Password@123",
      phone: "+12125550108",
      preferredLanguage: "en",
    },
    {
      name: "Marcus Bennett",
      email: "logistics.us@tradora.app",
      password: "Password@123",
      phone: "+14155550109",
      preferredLanguage: "en",
    },
    {
      name: "Sadia Afrin",
      email: "analyst@tradora.app",
      password: "Password@123",
      phone: "+8801711000010",
      preferredLanguage: "bn",
    },
  ];

  const users = [];
  for (const spec of userSpecs) {
    users.push(await ensureSeedUser(spec));
  }
  const ownerUser = users[0];
  const managerUser = users[1];

  // ==========================================
  // 2. SESSIONS (10) & VERIFICATIONS (10)
  // ==========================================
  const existingSessionCount = await prisma.session.count();
  if (existingSessionCount < 10) {
    for (let i = 0; i < 10; i++) {
      const token = `seed-session-token-${i + 1}-${crypto.randomBytes(4).toString("hex")}`;
      await prisma.session.upsert({
        where: { token },
        update: {},
        create: {
          userId: users[i].id,
          token,
          expiresAt: daysFromNow(30),
          ipAddress: i < 6 ? "103.145.12.10" : "192.0.2.44",
          userAgent: "TradoraSeed/1.0",
        },
      });
    }
  }

  const existingVerificationCount = await prisma.verification.count();
  if (existingVerificationCount < 10) {
    const needed = 10 - existingVerificationCount;
    for (let i = 0; i < needed; i++) {
      const idx = existingVerificationCount + i;
      await prisma.verification.create({
        data: {
          identifier: users[idx % users.length].email,
          value: `seed-verify-${idx + 1}-${crypto.randomBytes(6).toString("hex")}`,
          expiresAt: daysFromNow(7),
        },
      });
    }
  }

  // ==========================================
  // 3. ORGANIZATIONS (10: 5 BD + 5 US)
  // ==========================================
  const orgSpecs: Array<{
    name: string;
    slug: string;
    businessType: string;
    country: string;
    address: string;
    city: string;
    state?: string;
    zipCode: string;
    phone: string;
    email: string;
    currency: Currency;
    timezone: string;
    defaultTaxRate: number;
  }> = [
    {
      name: "Dhaka Textile & Supply Co.",
      slug: "dhaka-textile-supply",
      businessType: "Wholesale & Distribution",
      country: "Bangladesh",
      address: "House 42, Road 11, Banani",
      city: "Dhaka",
      state: "Dhaka",
      zipCode: "1213",
      phone: "+8801711000001",
      email: "ops@dhakatextile.bd",
      currency: "BDT",
      timezone: "Asia/Dhaka",
      defaultTaxRate: 7.5,
    },
    {
      name: "Pacific Supply Chain LLC",
      slug: "pacific-supply-usa",
      businessType: "E-Commerce Fulfillment",
      country: "United States",
      address: "4200 Harbor Blvd",
      city: "Los Angeles",
      state: "CA",
      zipCode: "90021",
      phone: "+13105550199",
      email: "ops@pacificsupply.us",
      currency: "USD",
      timezone: "America/Los_Angeles",
      defaultTaxRate: 8.25,
    },
    {
      name: "Chattogram Port Logistics Ltd.",
      slug: "chattogram-port-logistics",
      businessType: "Freight & Cold Chain",
      country: "Bangladesh",
      address: "88 Agrabad C/A",
      city: "Chattogram",
      state: "Chattogram",
      zipCode: "4100",
      phone: "+8801811223344",
      email: "dispatch@ctglogistics.bd",
      currency: "BDT",
      timezone: "Asia/Dhaka",
      defaultTaxRate: 5.0,
    },
    {
      name: "Narayanganj Knitwear Exports",
      slug: "narayanganj-knitwear",
      businessType: "Apparel Manufacturing",
      country: "Bangladesh",
      address: "BSCIC Industrial Estate, Fatullah",
      city: "Narayanganj",
      state: "Dhaka",
      zipCode: "1420",
      phone: "+8801715889900",
      email: "supply@nknitwear.bd",
      currency: "BDT",
      timezone: "Asia/Dhaka",
      defaultTaxRate: 7.5,
    },
    {
      name: "Bengal Agro & Packaging Co.",
      slug: "bengal-agro-packaging",
      businessType: "Agro & FMCG Distribution",
      country: "Bangladesh",
      address: "Plot 14, Tejgaon I/A",
      city: "Dhaka",
      state: "Dhaka",
      zipCode: "1208",
      phone: "+8801911445566",
      email: "hello@bengalagro.bd",
      currency: "BDT",
      timezone: "Asia/Dhaka",
      defaultTaxRate: 5.0,
    },
    {
      name: "Sylhet Tea & Spice Trading",
      slug: "sylhet-tea-trading",
      businessType: "Food & Beverage Supply",
      country: "Bangladesh",
      address: "Zindabazar Commercial Plaza",
      city: "Sylhet",
      state: "Sylhet",
      zipCode: "3100",
      phone: "+8801712334455",
      email: "orders@sylhettea.bd",
      currency: "BDT",
      timezone: "Asia/Dhaka",
      defaultTaxRate: 7.5,
    },
    {
      name: "Atlantic Apparel Distribution Inc.",
      slug: "atlantic-apparel-usa",
      businessType: "Apparel Wholesale",
      country: "United States",
      address: "350 5th Ave, Suite 2100",
      city: "New York",
      state: "NY",
      zipCode: "10118",
      phone: "+12125550177",
      email: "supply@atlanticapparel.us",
      currency: "USD",
      timezone: "America/New_York",
      defaultTaxRate: 8.875,
    },
    {
      name: "Lone Star Industrial Supply",
      slug: "lone-star-industrial",
      businessType: "Hardware & MRO",
      country: "United States",
      address: "7100 Katy Freeway",
      city: "Houston",
      state: "TX",
      zipCode: "77024",
      phone: "+17135550188",
      email: "sales@lonestarind.us",
      currency: "USD",
      timezone: "America/Chicago",
      defaultTaxRate: 6.25,
    },
    {
      name: "Great Lakes Medical Logistics",
      slug: "great-lakes-medical",
      businessType: "Healthcare Distribution",
      country: "United States",
      address: "920 W Fulton Market",
      city: "Chicago",
      state: "IL",
      zipCode: "60607",
      phone: "+13125550166",
      email: "compliance@greatlakesmed.us",
      currency: "USD",
      timezone: "America/Chicago",
      defaultTaxRate: 7.0,
    },
    {
      name: "Cascade Cold Storage LLC",
      slug: "cascade-cold-storage",
      businessType: "Cold Chain Warehousing",
      country: "United States",
      address: "1800 Harbor Island",
      city: "Seattle",
      state: "WA",
      zipCode: "98134",
      phone: "+12065550155",
      email: "hub@cascadecold.us",
      currency: "USD",
      timezone: "America/Los_Angeles",
      defaultTaxRate: 9.25,
    },
  ];

  const orgs = [];
  for (const spec of orgSpecs) {
    const org = await prisma.organization.upsert({
      where: { slug: spec.slug },
      update: { logo: "/logo.png" },
      create: {
        ...spec,
        logo: "/logo.png",
        defaultTaxRate: toPrismaDecimal(spec.defaultTaxRate),
        allowNegativeStock: false,
      },
    });
    orgs.push(org);
  }

  const bdOrg = orgs[0];
  const usOrg = orgs[1];

  // ==========================================
  // 4. ORGANIZATION MEMBERS (18+) & INVITATIONS (10)
  // ==========================================
  const memberLinks: Array<{ organizationId: string; userId: string; role: Role }> = [
    { organizationId: bdOrg.id, userId: ownerUser.id, role: "OWNER" },
    { organizationId: bdOrg.id, userId: managerUser.id, role: "MANAGER" },
    { organizationId: bdOrg.id, userId: users[2].id, role: "ADMIN" },
    { organizationId: bdOrg.id, userId: users[3].id, role: "STAFF" },
    { organizationId: bdOrg.id, userId: users[4].id, role: "MANAGER" },
    { organizationId: bdOrg.id, userId: users[5].id, role: "STAFF" },
    { organizationId: bdOrg.id, userId: users[9].id, role: "STAFF" },
    { organizationId: usOrg.id, userId: ownerUser.id, role: "OWNER" },
    { organizationId: usOrg.id, userId: users[6].id, role: "ADMIN" },
    { organizationId: usOrg.id, userId: users[7].id, role: "MANAGER" },
    { organizationId: usOrg.id, userId: users[8].id, role: "STAFF" },
  ];

  for (let i = 2; i < orgs.length; i++) {
    memberLinks.push({
      organizationId: orgs[i].id,
      userId: ownerUser.id,
      role: "OWNER",
    });
    memberLinks.push({
      organizationId: orgs[i].id,
      userId: users[i].id,
      role: "MANAGER",
    });
  }

  for (const link of memberLinks) {
    await prisma.organizationMember.upsert({
      where: {
        organizationId_userId: {
          organizationId: link.organizationId,
          userId: link.userId,
        },
      },
      update: {},
      create: link,
    });
  }

  await prisma.user.update({
    where: { id: ownerUser.id },
    data: { activeOrganizationId: bdOrg.id },
  });

  const existingInviteCount = await prisma.invitation.count({ where: { organizationId: bdOrg.id } });
  if (existingInviteCount < 10) {
    const inviteStatuses: InvitationStatus[] = [
      "PENDING",
      "PENDING",
      "PENDING",
      "ACCEPTED",
      "ACCEPTED",
      "ACCEPTED",
      "EXPIRED",
      "EXPIRED",
      "CANCELLED",
      "PENDING",
    ];
    const inviteRoles: Role[] = [
      "STAFF",
      "MANAGER",
      "ADMIN",
      "STAFF",
      "MANAGER",
      "STAFF",
      "STAFF",
      "MANAGER",
      "STAFF",
      "ADMIN",
    ];
    for (let i = existingInviteCount; i < 10; i++) {
      const token = `seed-invite-token-${i + 1}-${crypto.randomBytes(4).toString("hex")}`;
      await prisma.invitation.create({
        data: {
          organizationId: bdOrg.id,
          email: `invitee${i + 1}@dhakatextile.bd`,
          role: inviteRoles[i],
          token,
          status: inviteStatuses[i],
          invitedById: ownerUser.id,
          expiresAt: inviteStatuses[i] === "EXPIRED" ? daysAgo(2) : daysFromNow(7),
        },
      });
    }
  }

  // ==========================================
  // 5. CORE BUSINESS DATA FOR bdOrg (10+ PER TABLE)
  // ==========================================
  const existingCategoriesCount = await prisma.category.count({ where: { organizationId: bdOrg.id } });
  if (existingCategoriesCount < 10) {
    const categoryData = [
      { name: "Industrial Fabrics", slug: "industrial-fabrics", description: "Cotton, denim, and knit fabric rolls" },
      { name: "Export Packaging", slug: "export-packaging", description: "Corrugated cartons, tape, and poly bags" },
      { name: "Cotton & Blended Yarn", slug: "cotton-blended-yarn", description: "Combed and carded spinning yarns" },
      { name: "Garment Trims & Buttons", slug: "garment-trims-buttons", description: "Metal snaps, horn buttons, and rivets" },
      { name: "Zippers & Fasteners", slug: "zippers-fasteners", description: "YKK brass, nylon, and vislon zippers" },
      { name: "Woven & Care Labels", slug: "woven-care-labels", description: "Brand neck labels and wash-care tags" },
      { name: "Sewing Threads", slug: "sewing-threads", description: "Core-spun polyester sewing cones" },
      { name: "Textile Dyes & Chemicals", slug: "textile-dyes-chemicals", description: "Reactive dyes and enzyme softeners" },
      { name: "Warehouse Handling Gear", slug: "warehouse-handling-gear", description: "Pallets, stretch wrap, and barcode labels" },
      { name: "Finished Knit Apparel", slug: "finished-knit-apparel", description: "Export-ready polo and fleece lots" },
    ];
    for (const c of categoryData) {
      await prisma.category.upsert({
        where: { organizationId_slug: { organizationId: bdOrg.id, slug: c.slug } },
        update: {},
        create: { organizationId: bdOrg.id, ...c },
      });
    }
  }
  const bdCategories = await prisma.category.findMany({
    where: { organizationId: bdOrg.id, deletedAt: null },
    orderBy: { createdAt: "asc" },
  });

  const existingWarehousesCount = await prisma.warehouse.count({ where: { organizationId: bdOrg.id } });
  if (existingWarehousesCount < 10) {
    const warehouseData = [
      { name: "Dhaka Central Hub", code: "DHK-01", location: "Tejgaon I/A", city: "Dhaka", country: "Bangladesh", managerName: "Kamrul Islam", managerPhone: "+8801811000011", capacity: 50000 },
      { name: "Chattogram Port Depot", code: "CTG-01", location: "Agrabad C/A", city: "Chattogram", country: "Bangladesh", managerName: "Farhan Ahmed", managerPhone: "+8801911000022", capacity: 35000 },
      { name: "Gazipur Yarn Annex", code: "GAZ-01", location: "Tongi BSCIC", city: "Gazipur", country: "Bangladesh", managerName: "Rafiqul Islam", managerPhone: "+8801711000033", capacity: 28000 },
      { name: "Narayanganj Knit Vault", code: "NAR-01", location: "Fatullah Zone", city: "Narayanganj", country: "Bangladesh", managerName: "Sohel Rana", managerPhone: "+8801711000044", capacity: 24000 },
      { name: "Savar EPZ Transit", code: "SAV-01", location: "DEPZ Gate 2", city: "Savar", country: "Bangladesh", managerName: "Tanvir Hasan", managerPhone: "+8801811000055", capacity: 30000 },
      { name: "Ashulia Packaging Store", code: "ASH-01", location: "Zirabo Road", city: "Ashulia", country: "Bangladesh", managerName: "Naimul Haque", managerPhone: "+8801911000066", capacity: 18000 },
      { name: "Sylhet North Warehouse", code: "SYL-01", location: "Bisic Gotatikar", city: "Sylhet", country: "Bangladesh", managerName: "Mahbub Alam", managerPhone: "+8801711000077", capacity: 15000 },
      { name: "Khulna Southern Depot", code: "KHL-01", location: "Khalishpur I/A", city: "Khulna", country: "Bangladesh", managerName: "Imran Hossain", managerPhone: "+8801811000088", capacity: 16000 },
      { name: "Rajshahi Silk & Yarn Hub", code: "RAJ-01", location: "Sapora BSCIC", city: "Rajshahi", country: "Bangladesh", managerName: "Rashedul Karim", managerPhone: "+8801911000099", capacity: 12000 },
      { name: "Bogura Transit Cross-Dock", code: "BOG-01", location: "Sherpur Road", city: "Bogura", country: "Bangladesh", managerName: "Anisur Rahman", managerPhone: "+8801711000100", capacity: 14000 },
    ];
    for (const w of warehouseData) {
      await prisma.warehouse.upsert({
        where: { organizationId_code: { organizationId: bdOrg.id, code: w.code } },
        update: {},
        create: { organizationId: bdOrg.id, ...w },
      });
    }
  }
  const bdWarehouses = await prisma.warehouse.findMany({
    where: { organizationId: bdOrg.id, deletedAt: null },
    orderBy: { createdAt: "asc" },
  });

  const existingSuppliersCount = await prisma.supplier.count({ where: { organizationId: bdOrg.id } });
  if (existingSuppliersCount < 10) {
    const supplierData = [
      { name: "Gazipur Spinning Mills Ltd.", company: "Gazipur Spinning Group", email: "sales@gazipurmills.bd", phone: "+8801712000100", country: "Bangladesh", city: "Gazipur", contactPerson: "Tariq Mahmud", registrationNumber: "BIN-BD-889120", paymentTerms: "Net 30" },
      { name: "Padma Corrugated Packaging", company: "Padma Packaging Industries", email: "orders@padmapack.bd", phone: "+8801712000101", country: "Bangladesh", city: "Dhaka", contactPerson: "Shafiq Uddin", registrationNumber: "BIN-BD-441022", paymentTerms: "Net 15" },
      { name: "Meghna Denim & Twill Ltd.", company: "Meghna Textile Group", email: "b2b@meghnadenim.bd", phone: "+8801812000102", country: "Bangladesh", city: "Narayanganj", contactPerson: "Arman Kabir", registrationNumber: "BIN-BD-772190", paymentTerms: "Net 45" },
      { name: "Jamuna Trims & Accessories", company: "Jamuna Accessories BD", email: "supply@jamunatrims.bd", phone: "+8801912000103", country: "Bangladesh", city: "Savar", contactPerson: "Ritu Akter", registrationNumber: "BIN-BD-553201", paymentTerms: "50% Advance" },
      { name: "Delta Zippers Bangladesh", company: "Delta Fasteners Ltd.", email: "sales@deltazip.bd", phone: "+8801712000104", country: "Bangladesh", city: "Gazipur", contactPerson: "Hasibul Hasan", registrationNumber: "BIN-BD-990112", paymentTerms: "Net 30" },
      { name: "Sonargaon Label & Print", company: "Sonargaon Graphics", email: "print@sonargaonlabel.bd", phone: "+8801612000105", country: "Bangladesh", city: "Dhaka", contactPerson: "Nusrat Jahan", registrationNumber: "BIN-BD-318842", paymentTerms: "Cash on Delivery" },
      { name: "Karnaphuli Chemical Works", company: "Karnaphuli Dyes Ltd.", email: "chem@karnaphuli.bd", phone: "+8801812000106", country: "Bangladesh", city: "Chattogram", contactPerson: "Debashish Roy", registrationNumber: "BIN-BD-662410", paymentTerms: "Net 30" },
      { name: "Apex Sewing Thread Co.", company: "Apex Thread Mills", email: "dispatch@apexthread.bd", phone: "+8801712000107", country: "Bangladesh", city: "Ashulia", contactPerson: "Mizanur Rahman", registrationNumber: "BIN-BD-229140", paymentTerms: "Net 15" },
      { name: "Atlantic Cotton Brokers Inc.", company: "Atlantic Cotton US", email: "export@atlanticcotton.us", phone: "+19015550112", country: "United States", city: "Memphis", state: "TN", zipCode: "38103", contactPerson: "Robert Vance", registrationNumber: "EIN-94-881204", paymentTerms: "LC 60 Days" },
      { name: "Pacific Poly & Wrap Corp.", company: "Pacific Polymers LLC", email: "trade@pacificpoly.us", phone: "+13105550178", country: "United States", city: "Long Beach", state: "CA", zipCode: "90802", contactPerson: "Claire Lin", registrationNumber: "EIN-82-440192", paymentTerms: "Net 30" },
    ];
    for (let i = existingSuppliersCount; i < supplierData.length; i++) {
      await prisma.supplier.create({
        data: { organizationId: bdOrg.id, ...supplierData[i] },
      });
    }
  }
  const bdSuppliers = await prisma.supplier.findMany({
    where: { organizationId: bdOrg.id, deletedAt: null },
    orderBy: { createdAt: "asc" },
  });

  const existingCustomersCount = await prisma.customer.count({ where: { organizationId: bdOrg.id } });
  if (existingCustomersCount < 10) {
    const customerData = [
      { name: "Apex Apparels Dhaka", company: "Apex Apparels Ltd.", email: "procurement@apexbd.com", phone: "+8801715000200", country: "Bangladesh", city: "Dhaka", address: "Plot 19, Uttara Sector 7" },
      { name: "Beximco Knit Sourcing", company: "Beximco Retail Unit", email: "sourcing@bexretail.bd", phone: "+8801715000201", country: "Bangladesh", city: "Gazipur", address: "Sarabo, Kashimpur" },
      { name: "Aarong Artisan Craft", company: "BRAC Aarong Supply", email: "vendor@aarongcraft.bd", phone: "+8801815000202", country: "Bangladesh", city: "Dhaka", address: "346 Tejgaon Link Rd" },
      { name: "Yellow Fashion House", company: "Yellow Apparel BD", email: "buyers@yellowfashion.bd", phone: "+8801915000203", country: "Bangladesh", city: "Dhaka", address: "Gulshan Avenue 2" },
      { name: "Ecstasy Apparel Ltd.", company: "Ecstasy Retail Group", email: "orders@ecstasybd.com", phone: "+8801715000204", country: "Bangladesh", city: "Chattogram", address: "Nasirabad Avenue" },
      { name: "Sailor Lifestyle Mart", company: "Epyllion Sailor", email: "merch@sailorbd.com", phone: "+8801615000205", country: "Bangladesh", city: "Dhaka", address: "Mirpur DOHS" },
      { name: "Square Fashions Export", company: "Square Apparel Div", email: "materials@squarefash.bd", phone: "+8801715000206", country: "Bangladesh", city: "Gazipur", address: "Valuka Factory Zone" },
      { name: "Ha-Meem Denim Hub", company: "Ha-Meem Group", email: "denim@hameembd.com", phone: "+8801815000207", country: "Bangladesh", city: "Ashulia", address: "Narsinghapur, Ashulia" },
      { name: "Hudson Bay Importers", company: "Hudson Bay NYC LLC", email: "buying@hudsonbayus.com", phone: "+12125550134", country: "United States", city: "New York", state: "NY", zipCode: "10018", address: "525 7th Ave" },
      { name: "West Coast Basics Co.", company: "West Coast Apparel", email: "supply@wcbasics.us", phone: "+12135550191", country: "United States", city: "Los Angeles", state: "CA", zipCode: "90015", address: "1100 Santee St" },
    ];
    for (let i = existingCustomersCount; i < customerData.length; i++) {
      await prisma.customer.create({
        data: { organizationId: bdOrg.id, ...customerData[i] },
      });
    }
  }
  const bdCustomers = await prisma.customer.findMany({
    where: { organizationId: bdOrg.id, deletedAt: null },
    orderBy: { createdAt: "asc" },
  });

  const existingProductsCount = await prisma.product.count({ where: { organizationId: bdOrg.id } });
  if (existingProductsCount < 10) {
    const productData = [
      { sku: "FAB-COT-30S", name: "Combed Cotton Yarn 30s", unit: "kg", costPrice: 340, sellingPrice: 425, minStockLevel: 100, catIdx: 2, barcode: "880100010001" },
      { sku: "PKG-CTN-5PLY", name: "5-Ply Export Master Carton", unit: "pcs", costPrice: 85, sellingPrice: 120, minStockLevel: 250, catIdx: 1, barcode: "880100010002" },
      { sku: "FAB-DNM-12OZ", name: "Indigo Stretch Denim 12oz", unit: "meter", costPrice: 260, sellingPrice: 345, minStockLevel: 150, catIdx: 0, barcode: "880100010003" },
      { sku: "FAB-FLC-320", name: "Brushed Fleece Knit 320GSM", unit: "kg", costPrice: 480, sellingPrice: 610, minStockLevel: 120, catIdx: 0, barcode: "880100010004" },
      { sku: "TRM-BTN-18MM", name: "Antique Brass Shank Button 18mm", unit: "box", costPrice: 650, sellingPrice: 890, minStockLevel: 40, catIdx: 3, barcode: "880100010005" },
      { sku: "ZIP-YKK-7IN", name: "Heavy Brass Jeans Zipper 7-inch", unit: "pcs", costPrice: 24, sellingPrice: 38, minStockLevel: 500, catIdx: 4, barcode: "880100010006" },
      { sku: "LBL-WVN-STD", name: "Satin Woven Neck & Care Label Roll", unit: "roll", costPrice: 950, sellingPrice: 1350, minStockLevel: 30, catIdx: 5, barcode: "880100010007" },
      { sku: "THR-PLY-402", name: "Core-Spun Sewing Thread 40/2 Cone", unit: "pcs", costPrice: 110, sellingPrice: 155, minStockLevel: 200, catIdx: 6, barcode: "880100010008" },
      { sku: "CHM-DYE-NVY", name: "Reactive Navy Blue Dye Drum", unit: "kg", costPrice: 780, sellingPrice: 990, minStockLevel: 60, catIdx: 7, barcode: "880100010009" },
      { sku: "WH-WRP-18IN", name: "Industrial Pallet Stretch Film 18in", unit: "roll", costPrice: 520, sellingPrice: 710, minStockLevel: 50, catIdx: 8, barcode: "880100010010" },
    ];
    for (const p of productData) {
      await prisma.product.upsert({
        where: { organizationId_sku: { organizationId: bdOrg.id, sku: p.sku } },
        update: {},
        create: {
          organizationId: bdOrg.id,
          categoryId: bdCategories[p.catIdx % bdCategories.length]?.id ?? null,
          name: p.name,
          sku: p.sku,
          barcode: p.barcode,
          unit: p.unit,
          costPrice: toPrismaDecimal(p.costPrice),
          sellingPrice: toPrismaDecimal(p.sellingPrice),
          minStockLevel: p.minStockLevel,
          status: "ACTIVE",
        },
      });
    }
  }
  const bdProducts = await prisma.product.findMany({
    where: { organizationId: bdOrg.id, deletedAt: null },
    orderBy: { createdAt: "asc" },
  });

  // INVENTORIES (14+ rows across warehouses; includes 3 intentional low-stock items)
  const inventoryPlan = [
    { prodIdx: 0, whIdx: 0, qty: 450 },
    { prodIdx: 0, whIdx: 1, qty: 180 },
    { prodIdx: 1, whIdx: 0, qty: 180 }, // low stock (< 250)
    { prodIdx: 2, whIdx: 3, qty: 620 },
    { prodIdx: 3, whIdx: 2, qty: 340 },
    { prodIdx: 4, whIdx: 4, qty: 25 }, // low stock (< 40)
    { prodIdx: 5, whIdx: 0, qty: 1200 },
    { prodIdx: 5, whIdx: 5, qty: 800 },
    { prodIdx: 6, whIdx: 6, qty: 95 },
    { prodIdx: 7, whIdx: 7, qty: 480 },
    { prodIdx: 8, whIdx: 1, qty: 35 }, // low stock (< 60)
    { prodIdx: 9, whIdx: 8, qty: 110 },
    { prodIdx: 2, whIdx: 9, qty: 260 },
    { prodIdx: 3, whIdx: 0, qty: 210 },
  ];
  for (const inv of inventoryPlan) {
    const product = bdProducts[inv.prodIdx % bdProducts.length];
    const warehouse = bdWarehouses[inv.whIdx % bdWarehouses.length];
    await prisma.inventory.upsert({
      where: {
        organizationId_productId_warehouseId: {
          organizationId: bdOrg.id,
          productId: product.id,
          warehouseId: warehouse.id,
        },
      },
      update: {},
      create: {
        organizationId: bdOrg.id,
        productId: product.id,
        warehouseId: warehouse.id,
        quantity: inv.qty,
        reservedQuantity: 0,
      },
    });
  }

  // STOCK MOVEMENTS (12)
  const existingMovementCount = await prisma.stockMovement.count({ where: { organizationId: bdOrg.id } });
  if (existingMovementCount < 10) {
    const moveTypes: StockMovementType[] = [
      "STOCK_IN",
      "PURCHASE_RECEIVE",
      "SALE_DEDUCT",
      "TRANSFER_OUT",
      "TRANSFER_IN",
      "ADJUSTMENT",
      "STOCK_IN",
      "SALE_DEDUCT",
      "STOCK_OUT",
      "PURCHASE_RECEIVE",
      "ADJUSTMENT",
      "STOCK_IN",
    ];
    for (let i = existingMovementCount; i < 12; i++) {
      const prod = bdProducts[i % bdProducts.length];
      const wh = bdWarehouses[i % bdWarehouses.length];
      const targetWh = moveTypes[i].startsWith("TRANSFER")
        ? bdWarehouses[(i + 1) % bdWarehouses.length]
        : null;
      await prisma.stockMovement.create({
        data: {
          organizationId: bdOrg.id,
          productId: prod.id,
          warehouseId: wh.id,
          targetWarehouseId: targetWh?.id ?? null,
          type: moveTypes[i],
          quantity: 50 + i * 10,
          previousQuantity: 200,
          newQuantity: moveTypes[i] === "SALE_DEDUCT" || moveTypes[i] === "STOCK_OUT" || moveTypes[i] === "TRANSFER_OUT" ? 150 : 250 + i * 10,
          referenceType: "SEED",
          reason: `Seed movement #${i + 1} for ${prod.sku}`,
          createdById: users[i % 5].id,
          createdAt: daysAgo(15 - i),
        },
      });
    }
  }

  // PURCHASE ORDERS (10) & PURCHASE ORDER ITEMS (14+)
  const existingPOCount = await prisma.purchaseOrder.count({ where: { organizationId: bdOrg.id } });
  const poStatuses: PurchaseOrderStatus[] = [
    "ORDERED",
    "RECEIVED",
    "RECEIVED",
    "PARTIALLY_RECEIVED",
    "APPROVED",
    "PENDING",
    "DRAFT",
    "RECEIVED",
    "ORDERED",
    "CANCELLED",
  ];
  if (existingPOCount < 10) {
    for (let i = existingPOCount; i < 10; i++) {
      const orderNumber = `PO-202612-S${String(i + 1).padStart(3, "0")}`;
      const existingPo = await prisma.purchaseOrder.findUnique({
        where: { organizationId_orderNumber: { organizationId: bdOrg.id, orderNumber } },
      });
      if (existingPo) continue;

      const prodA = bdProducts[i % bdProducts.length];
      const prodB = bdProducts[(i + 1) % bdProducts.length];
      const qtyA = 100 + i * 25;
      const qtyB = 50 + i * 15;
      const priceA = Number(prodA.costPrice);
      const priceB = Number(prodB.costPrice);
      const lineA = qtyA * priceA;
      const lineB = qtyB * priceB;
      const subtotal = lineA + lineB;
      const taxAmount = Math.round(subtotal * 0.075 * 100) / 100;
      const shippingCost = 1500 + i * 200;
      const grandTotal = subtotal + taxAmount + shippingCost;
      const status = poStatuses[i];

      await prisma.purchaseOrder.create({
        data: {
          organizationId: bdOrg.id,
          orderNumber,
          supplierId: bdSuppliers[i % bdSuppliers.length].id,
          warehouseId: bdWarehouses[i % bdWarehouses.length].id,
          status,
          currency: "BDT",
          subtotal: toPrismaDecimal(subtotal),
          taxRate: toPrismaDecimal(7.5),
          taxAmount: toPrismaDecimal(taxAmount),
          shippingCost: toPrismaDecimal(shippingCost),
          grandTotal: toPrismaDecimal(grandTotal),
          orderDate: daysAgo(45 - i * 4),
          expectedDate: daysFromNow(i + 2),
          receivedDate: status === "RECEIVED" ? daysAgo(20 - i) : null,
          notes: `Scheduled procurement batch #${i + 1}`,
          createdById: ownerUser.id,
          items: {
            create: [
              {
                productId: prodA.id,
                quantity: qtyA,
                receivedQuantity:
                  status === "RECEIVED" ? qtyA : status === "PARTIALLY_RECEIVED" ? Math.floor(qtyA / 2) : 0,
                unitPrice: toPrismaDecimal(priceA),
                totalPrice: toPrismaDecimal(lineA),
              },
              {
                productId: prodB.id,
                quantity: qtyB,
                receivedQuantity: status === "RECEIVED" ? qtyB : 0,
                unitPrice: toPrismaDecimal(priceB),
                totalPrice: toPrismaDecimal(lineB),
              },
            ],
          },
        },
      });
    }
  }
  const bdPOs = await prisma.purchaseOrder.findMany({
    where: { organizationId: bdOrg.id, deletedAt: null },
    orderBy: { orderDate: "desc" },
  });

  // SALES ORDERS (10) & SALES ORDER ITEMS (14+)
  const existingSOCount = await prisma.salesOrder.count({ where: { organizationId: bdOrg.id } });
  const soStatuses: SalesOrderStatus[] = [
    "CONFIRMED",
    "DELIVERED",
    "DELIVERED",
    "SHIPPED",
    "PROCESSING",
    "CONFIRMED",
    "DELIVERED",
    "DRAFT",
    "SHIPPED",
    "CANCELLED",
  ];
  const soPayStatuses: PaymentStatus[] = [
    "PAID",
    "PAID",
    "PAID",
    "PARTIAL",
    "UNPAID",
    "PARTIAL",
    "PAID",
    "UNPAID",
    "PAID",
    "REFUNDED",
  ];
  if (existingSOCount < 10) {
    for (let i = existingSOCount; i < 10; i++) {
      const orderNumber = `SO-202612-S${String(i + 1).padStart(3, "0")}`;
      const existingSo = await prisma.salesOrder.findUnique({
        where: { organizationId_orderNumber: { organizationId: bdOrg.id, orderNumber } },
      });
      if (existingSo) continue;

      const prodA = bdProducts[i % bdProducts.length];
      const prodB = bdProducts[(i + 2) % bdProducts.length];
      const qtyA = 40 + i * 10;
      const qtyB = 25 + i * 5;
      const priceA = Number(prodA.sellingPrice);
      const priceB = Number(prodB.sellingPrice);
      const lineA = qtyA * priceA;
      const lineB = qtyB * priceB;
      const subtotal = lineA + lineB;
      const discount = i % 3 === 0 ? 1000 : 0;
      const taxable = subtotal - discount;
      const taxAmount = Math.round(taxable * 0.075 * 100) / 100;
      const shippingCost = 850 + i * 120;
      const grandTotal = taxable + taxAmount + shippingCost;
      const payStatus = soPayStatuses[i];
      const paidAmount =
        payStatus === "PAID"
          ? grandTotal
          : payStatus === "PARTIAL"
          ? Math.round(grandTotal * 0.5 * 100) / 100
          : 0;
      const status = soStatuses[i];

      await prisma.salesOrder.create({
        data: {
          organizationId: bdOrg.id,
          orderNumber,
          customerId: bdCustomers[i % bdCustomers.length].id,
          warehouseId: bdWarehouses[i % bdWarehouses.length].id,
          status,
          paymentStatus: payStatus,
          currency: "BDT",
          subtotal: toPrismaDecimal(subtotal),
          discountAmount: toPrismaDecimal(discount),
          taxRate: toPrismaDecimal(7.5),
          taxAmount: toPrismaDecimal(taxAmount),
          shippingCost: toPrismaDecimal(shippingCost),
          grandTotal: toPrismaDecimal(grandTotal),
          paidAmount: toPrismaDecimal(paidAmount),
          stockDeducted: status !== "DRAFT" && status !== "CANCELLED",
          orderDate: daysAgo(35 - i * 3),
          notes: `Customer fulfillment order #${i + 1}`,
          createdById: ownerUser.id,
          items: {
            create: [
              {
                productId: prodA.id,
                quantity: qtyA,
                unitPrice: toPrismaDecimal(priceA),
                totalPrice: toPrismaDecimal(lineA),
              },
              {
                productId: prodB.id,
                quantity: qtyB,
                unitPrice: toPrismaDecimal(priceB),
                totalPrice: toPrismaDecimal(lineB),
              },
            ],
          },
        },
      });
    }
  }
  const bdSOs = await prisma.salesOrder.findMany({
    where: { organizationId: bdOrg.id, deletedAt: null },
    orderBy: { orderDate: "desc" },
  });

  // SHIPMENTS (10)
  const existingShipmentCount = await prisma.shipment.count({ where: { organizationId: bdOrg.id } });
  const shipStatuses: ShipmentStatus[] = [
    "IN_TRANSIT",
    "DELIVERED",
    "DELIVERED",
    "OUT_FOR_DELIVERY",
    "PREPARING",
    "PENDING",
    "DELIVERED",
    "IN_TRANSIT",
    "FAILED",
    "RETURNED",
  ];
  const carriers = [
    "Steadfast Logistics BD",
    "Sundarban Courier Service",
    "SA Paribahan Cargo",
    "Pathao Express Freight",
    "RedX Supply Logistics",
  ];
  if (existingShipmentCount < 10) {
    for (let i = existingShipmentCount; i < 10; i++) {
      const shipmentNumber = `SHP-202612-S${String(i + 1).padStart(3, "0")}`;
      const existingShp = await prisma.shipment.findUnique({
        where: { organizationId_shipmentNumber: { organizationId: bdOrg.id, shipmentNumber } },
      });
      if (existingShp) continue;

      const so = bdSOs[i % bdSOs.length];
      const wh = bdWarehouses[i % bdWarehouses.length];
      const st = shipStatuses[i];
      await prisma.shipment.create({
        data: {
          organizationId: bdOrg.id,
          shipmentNumber,
          salesOrderId: so.id,
          warehouseId: wh.id,
          carrier: carriers[i % carriers.length],
          trackingNumber: `TRK-BD-${880100 + i}`,
          shippingCost: toPrismaDecimal(950 + i * 150),
          status: st,
          estimatedDeliveryDate: daysFromNow(i % 5),
          actualDeliveryDate: st === "DELIVERED" ? daysAgo(i + 1) : null,
          trackingEvents: [
            {
              status: "PENDING",
              location: wh.name,
              note: "Dispatch manifest created",
              timestamp: daysAgo(i + 3).toISOString(),
            },
            {
              status: st,
              location: st === "DELIVERED" ? "Customer Receiving Dock" : "Dhaka Transit Hub",
              note: `Updated status to ${st.replace(/_/g, " ")}`,
              timestamp: daysAgo(i).toISOString(),
            },
          ],
          createdById: ownerUser.id,
        },
      });
    }
  }

  // TRANSACTIONS (14 across last 6 months for charts)
  const existingTxCount = await prisma.transaction.count({ where: { organizationId: bdOrg.id } });
  if (existingTxCount < 12) {
    const bdMethods: PaymentMethod[] = ["BKASH", "NAGAD", "BANK_TRANSFER", "CASH", "CARD"];
    const txPlan: Array<{
      type: TransactionType;
      category: string;
      amount: number;
      method: PaymentMethod;
      status: TransactionStatus;
      daysAgoVal: number;
      poIdx?: number;
      soIdx?: number;
      desc: string;
    }> = [
      { type: "INCOME", category: "Sales Revenue", amount: 145000, method: "BKASH", status: "COMPLETED", daysAgoVal: 155, soIdx: 0, desc: "Monthly wholesale settlement (Month -5)" },
      { type: "EXPENSE", category: "Inventory Purchase", amount: 92000, method: "BANK_TRANSFER", status: "COMPLETED", daysAgoVal: 150, poIdx: 0, desc: "Yarn mill procurement (Month -5)" },
      { type: "INCOME", category: "Sales Revenue", amount: 188000, method: "BANK_TRANSFER", status: "COMPLETED", daysAgoVal: 125, soIdx: 1, desc: "Export fabric invoice settled (Month -4)" },
      { type: "EXPENSE", category: "Warehouse Rent", amount: 65000, method: "BANK_TRANSFER", status: "COMPLETED", daysAgoVal: 120, desc: "Tejgaon & Chattogram hub lease (Month -4)" },
      { type: "INCOME", category: "Sales Revenue", amount: 215000, method: "NAGAD", status: "COMPLETED", daysAgoVal: 95, soIdx: 2, desc: "Knitwear bulk delivery payment (Month -3)" },
      { type: "EXPENSE", category: "Inventory Purchase", amount: 118000, method: "BANK_TRANSFER", status: "COMPLETED", daysAgoVal: 90, poIdx: 1, desc: "Denim roll shipment paid (Month -3)" },
      { type: "INCOME", category: "Sales Revenue", amount: 242000, method: "BANK_TRANSFER", status: "COMPLETED", daysAgoVal: 65, soIdx: 3, desc: "Apparel trims & yarn order (Month -2)" },
      { type: "EXPENSE", category: "Shipping & Logistics", amount: 74000, method: "BKASH", status: "COMPLETED", daysAgoVal: 60, desc: "Regional courier & freight (Month -2)" },
      { type: "INCOME", category: "Sales Revenue", amount: 279000, method: "BKASH", status: "COMPLETED", daysAgoVal: 35, soIdx: 4, desc: "Peak season textile fulfillment (Month -1)" },
      { type: "EXPENSE", category: "Inventory Purchase", amount: 136000, method: "BANK_TRANSFER", status: "COMPLETED", daysAgoVal: 32, poIdx: 2, desc: "Carton & zipper replenishment (Month -1)" },
      { type: "INCOME", category: "Sales Revenue", amount: 196500, method: "NAGAD", status: "COMPLETED", daysAgoVal: 5, soIdx: 5, desc: "Current month sales collection" },
      { type: "EXPENSE", category: "Utilities", amount: 28500, method: "BKASH", status: "COMPLETED", daysAgoVal: 3, desc: "Warehouse power & internet utilities" },
      { type: "EXPENSE", category: "Salaries & Payroll", amount: 85000, method: "BANK_TRANSFER", status: "COMPLETED", daysAgoVal: 2, desc: "Operations staff monthly payroll" },
      { type: "INCOME", category: "Sales Revenue", amount: 54000, method: bdMethods[3], status: "PENDING", daysAgoVal: 1, soIdx: 6, desc: "Pending cash collection on delivery" },
    ];

    for (let i = existingTxCount; i < txPlan.length; i++) {
      const tx = txPlan[i];
      await prisma.transaction.create({
        data: {
          organizationId: bdOrg.id,
          type: tx.type,
          category: tx.category,
          amount: toPrismaDecimal(tx.amount),
          currency: "BDT",
          paymentMethod: tx.method,
          status: tx.status,
          purchaseOrderId: tx.poIdx !== undefined ? bdPOs[tx.poIdx % bdPOs.length]?.id : null,
          salesOrderId: tx.soIdx !== undefined ? bdSOs[tx.soIdx % bdSOs.length]?.id : null,
          reference: `TRX-SEED-${202600 + i}`,
          description: tx.desc,
          transactionDate: daysAgo(tx.daysAgoVal),
          createdById: ownerUser.id,
        },
      });
    }
  }

  // ACTIVITY LOGS (12)
  const existingActCount = await prisma.activityLog.count({ where: { organizationId: bdOrg.id } });
  if (existingActCount < 10) {
    const actions = [
      { action: "ORGANIZATION_CREATED", entityType: "Organization" },
      { action: "SUPPLIER_CREATED", entityType: "Supplier" },
      { action: "WAREHOUSE_CREATED", entityType: "Warehouse" },
      { action: "PRODUCT_CREATED", entityType: "Product" },
      { action: "INVENTORY_STOCK_IN", entityType: "Inventory" },
      { action: "PURCHASE_ORDER_CREATED", entityType: "PurchaseOrder" },
      { action: "PURCHASE_ORDER_RECEIVED", entityType: "PurchaseOrder" },
      { action: "SALES_ORDER_CREATED", entityType: "SalesOrder" },
      { action: "SHIPMENT_UPDATED", entityType: "Shipment" },
      { action: "TRANSACTION_RECORDED", entityType: "Transaction" },
      { action: "AI_DOCUMENT_UPLOADED", entityType: "Document" },
      { action: "INVENTORY_TRANSFERRED", entityType: "Inventory" },
    ];
    for (let i = existingActCount; i < actions.length; i++) {
      await prisma.activityLog.create({
        data: {
          organizationId: bdOrg.id,
          userId: users[i % 4].id,
          action: actions[i].action,
          entityType: actions[i].entityType,
          entityId: bdOrg.id,
          metadata: { seeded: true, sequence: i + 1 },
          createdAt: daysAgo(12 - i),
        },
      });
    }
  }

  // NOTIFICATIONS (10)
  const existingNotifCount = await prisma.notification.count({ where: { organizationId: bdOrg.id } });
  if (existingNotifCount < 10) {
    const notifSpecs: Array<{ type: NotificationType; title: string; message: string; isRead: boolean }> = [
      { type: "LOW_STOCK", title: "Low Stock: 5-Ply Export Master Carton", message: "PKG-CTN-5PLY in Dhaka Central Hub has 180 pcs remaining (min: 250).", isRead: false },
      { type: "LOW_STOCK", title: "Low Stock: Antique Brass Shank Button 18mm", message: "TRM-BTN-18MM in Savar EPZ Transit has 25 box remaining (min: 40).", isRead: false },
      { type: "LOW_STOCK", title: "Low Stock: Reactive Navy Blue Dye Drum", message: "CHM-DYE-NVY in Chattogram Port Depot has 35 kg remaining (min: 60).", isRead: false },
      { type: "ORDER_UPDATE", title: "Purchase Order Ordered", message: "PO-202612-S001 is scheduled for delivery from Gazipur Spinning Mills.", isRead: false },
      { type: "SHIPMENT_UPDATE", title: "Shipment In Transit", message: "SHP-202612-S001 departed Dhaka Central Hub via Steadfast Logistics BD.", isRead: false },
      { type: "ORDER_UPDATE", title: "Sales Order Paid", message: "SO-202612-S002 payment confirmed via bKash.", isRead: true },
      { type: "SHIPMENT_UPDATE", title: "Shipment Delivered", message: "SHP-202612-S002 successfully delivered to Apex Apparels Dhaka.", isRead: true },
      { type: "INVITATION", title: "Team Invitation Accepted", message: "Nadia Rahman joined Dhaka Textile & Supply Co. as MANAGER.", isRead: true },
      { type: "SYSTEM", title: "Knowledge Base Indexed", message: "10 supply chain policy & supplier contract documents indexed for AI RAG.", isRead: true },
      { type: "SYSTEM", title: "Monthly Financial Snapshot Ready", message: "Review your BDT Revenue vs Expenses report on the executive dashboard.", isRead: false },
    ];
    for (let i = existingNotifCount; i < notifSpecs.length; i++) {
      await prisma.notification.create({
        data: {
          organizationId: bdOrg.id,
          userId: ownerUser.id,
          ...notifSpecs[i],
          createdAt: daysAgo(10 - i),
        },
      });
    }
  }

  // DOCUMENTS (10) & DOCUMENT CHUNKS (20)
  const existingDocCount = await prisma.document.count({ where: { organizationId: bdOrg.id } });
  if (existingDocCount < 10) {
    const docSpecs: Array<{
      title: string;
      fileName: string;
      fileType: DocumentType;
      text: string;
    }> = [
      {
        title: "Gazipur Spinning Master Supply Contract 2026",
        fileName: "gazipur-spinning-contract-2026.pdf",
        fileType: "PDF",
        text: "Master Supply Agreement with Gazipur Spinning Mills Ltd. Payment terms are Net 30 days via Bank Transfer or LC. Minimum order quantity for Combed Cotton Yarn 30s (FAB-COT-30S) is 200 kg with a 5-day Dhaka delivery SLA and 2% late delivery penalty.",
      },
      {
        title: "Bangladesh & US Export Tariff Reference Guide",
        fileName: "bd-us-export-tariffs.pdf",
        fileType: "PDF",
        text: "Standard VAT/Tax default for Bangladesh domestic wholesale is 7.5%. US shipments to Los Angeles (CA) and New York (NY) require commercial invoices, HS code 5205 for cotton yarn, and packing list verification.",
      },
      {
        title: "Warehouse Safety & Cycle Count SOP",
        fileName: "warehouse-cycle-count-sop.docx",
        fileType: "DOCX",
        text: "All 10 regional warehouses must run weekly cycle counts on high-velocity SKUs. Negative stock is disabled by default. Any variance exceeding 2% requires Manager approval and documented StockAdjustment reason.",
      },
      {
        title: "Steadfast & Sundarban Carrier SLA Schedule",
        fileName: "bd-carrier-sla.txt",
        fileType: "TXT",
        text: "Dhaka metro next-day delivery SLA is 24 hours. Chattogram and Sylhet inter-district freight transit takes 48 to 72 hours. Failed deliveries must be logged in Shipments with location checkpoints.",
      },
      {
        title: "Supplier Price Catalog Q4 2026",
        fileName: "supplier-price-catalog-q4.csv",
        fileType: "CSV",
        text: "SKU,Name,CostBDT,SellingBDT,MinStock\nFAB-COT-30S,Combed Cotton Yarn 30s,340,425,100\nPKG-CTN-5PLY,5-Ply Export Master Carton,85,120,250\nFAB-DNM-12OZ,Indigo Stretch Denim 12oz,260,345,150",
      },
      {
        title: "Meghna Denim Quality Inspection Checklist",
        fileName: "meghna-denim-qc.docx",
        fileType: "DOCX",
        text: "Inspect every 12oz stretch denim roll for shrinkage under 3%, colorfastness grade 4+, and GSM tolerance +/-5%. Reject defective rolls before Purchase Order receiving confirmation.",
      },
      {
        title: "bKash & Nagad Merchant Settlement Policy",
        fileName: "bd-mobile-payments-policy.txt",
        fileType: "TXT",
        text: "Customer payments received via bKash or Nagad must record the exact TRX reference ID in Transactions. Reconciliation runs daily at 18:00 Asia/Dhaka.",
      },
      {
        title: "Padma Packaging Volume Rebate Agreement",
        fileName: "padma-packaging-rebate.pdf",
        fileType: "PDF",
        text: "Orders exceeding 5,000 units of 5-Ply Export Master Cartons per quarter qualify for a 4.5% volume rebate from Padma Corrugated Packaging.",
      },
      {
        title: "Hazardous Chemical & Dye Storage Protocol",
        fileName: "chemical-dye-storage-protocol.pdf",
        fileType: "PDF",
        text: "Reactive Navy Blue Dye Drums (CHM-DYE-NVY) must be stored in ventilated bays at Chattogram Port Depot with spill containment pallets and minimum reserve stock of 60 kg.",
      },
      {
        title: "Annual Procurement Reorder Playbook",
        fileName: "procurement-reorder-playbook.txt",
        fileType: "TXT",
        text: "When inventory falls at or below minStockLevel, Procurement generates a draft PO targeting 2x minimum stock or +10 units buffer using the most recent preferred supplier.",
      },
    ];

    for (let i = existingDocCount; i < docSpecs.length; i++) {
      const spec = docSpecs[i];
      const doc = await prisma.document.create({
        data: {
          organizationId: bdOrg.id,
          uploadedById: ownerUser.id,
          title: spec.title,
          fileName: spec.fileName,
          fileType: spec.fileType,
          fileSize: Buffer.byteLength(spec.text, "utf8") * 4,
          rawText: spec.text,
          status: "PROCESSED",
          chunkCount: 2,
        },
      });

      const midpoint = Math.floor(spec.text.length / 2);
      await prisma.documentChunk.createMany({
        data: [
          {
            documentId: doc.id,
            organizationId: bdOrg.id,
            chunkIndex: 0,
            content: spec.text.slice(0, midpoint).trim(),
            metadata: { title: spec.title, fileName: spec.fileName },
          },
          {
            documentId: doc.id,
            organizationId: bdOrg.id,
            chunkIndex: 1,
            content: spec.text.slice(midpoint).trim(),
            metadata: { title: spec.title, fileName: spec.fileName },
          },
        ],
      });
    }
  }

  // AI CONVERSATIONS (10) & AI MESSAGES (20)
  const existingConvCount = await prisma.aIConversation.count({
    where: { organizationId: bdOrg.id },
  });
  if (existingConvCount < 10) {
    const qaPairs = [
      {
        title: "Low stock items check",
        q: "Which products are running low on stock?",
        a: "Three products are below minimum stock thresholds: **5-Ply Export Master Carton** (`PKG-CTN-5PLY`, 180 / 250 pcs), **Antique Brass Shank Button 18mm** (`TRM-BTN-18MM`, 25 / 40 box), and **Reactive Navy Blue Dye Drum** (`CHM-DYE-NVY`, 35 / 60 kg).",
        sourceLabel: "Low Stock Inventory Query",
      },
      {
        title: "Monthly financial summary",
        q: "What was our total expense and revenue this month?",
        a: "This month's completed sales revenue is **৳196,500.00** against **৳113,500.00** in recorded operating expenses (utilities and payroll), yielding a positive net cash flow.",
        sourceLabel: "Monthly Financial Summary",
      },
      {
        title: "Gazipur Spinning contract terms",
        q: "What are the payment terms in our Gazipur Spinning contract?",
        a: "Per **Gazipur Spinning Master Supply Contract 2026**, payment terms are **Net 30 days** via Bank Transfer or LC, with a 200 kg MOQ for Combed Cotton Yarn 30s and a 5-day Dhaka delivery SLA.",
        sourceLabel: "Gazipur Spinning Master Supply Contract 2026",
      },
      {
        title: "Active shipments overview",
        q: "Show me shipments currently in transit.",
        a: "There are active shipments in `IN_TRANSIT` and `OUT_FOR_DELIVERY` handled by Steadfast Logistics BD, Sundarban Courier Service, and RedX Supply Logistics.",
        sourceLabel: "Shipment Status Tool",
      },
      {
        title: "Top selling products",
        q: "Which products sell the most?",
        a: "**Combed Cotton Yarn 30s** (`FAB-COT-30S`) and **Indigo Stretch Denim 12oz** (`FAB-DNM-12OZ`) lead revenue across your Dhaka and Gazipur customer orders.",
        sourceLabel: "Top Selling Products Tool",
      },
      {
        title: "Warehouse stock distribution",
        q: "Which warehouse holds the highest inventory?",
        a: "**Dhaka Central Hub (`DHK-01`)** holds the largest combined inventory volume across yarn, zippers, cartons, and fleece rolls.",
        sourceLabel: "Warehouse Inventory Overview",
      },
      {
        title: "Pending purchase orders",
        q: "How many purchase orders are pending or ordered?",
        a: "You have open purchase orders in `PENDING`, `APPROVED`, `ORDERED`, and `PARTIALLY_RECEIVED` statuses awaiting warehouse receipt.",
        sourceLabel: "Purchase Orders Summary",
      },
      {
        title: "Padma Packaging volume rebate",
        q: "Do we get a volume rebate from Padma Packaging?",
        a: "Yes — according to **Padma Packaging Volume Rebate Agreement**, quarterly orders exceeding 5,000 units of 5-Ply Export Master Cartons qualify for a **4.5% volume rebate**.",
        sourceLabel: "Padma Packaging Volume Rebate Agreement",
      },
      {
        title: "Weekly reorder plan",
        q: "What should I reorder this week?",
        a: "Prioritize reordering **5-Ply Export Master Carton** (shortfall 70 pcs), **Antique Brass Shank Button 18mm** (shortfall 15 boxes), and **Reactive Navy Blue Dye Drum** (shortfall 25 kg).",
        sourceLabel: "Procurement Reorder Recommendations",
      },
      {
        title: "bKash & Nagad reconciliation rules",
        q: "How should bKash and Nagad payments be reconciled?",
        a: "According to **bKash & Nagad Merchant Settlement Policy**, each transaction must store the exact TRX reference ID and reconcile daily at **18:00 Asia/Dhaka**.",
        sourceLabel: "bKash & Nagad Merchant Settlement Policy",
      },
    ];

    for (let i = existingConvCount; i < qaPairs.length; i++) {
      const qa = qaPairs[i];
      await prisma.aIConversation.create({
        data: {
          organizationId: bdOrg.id,
          userId: ownerUser.id,
          title: qa.title,
          messages: {
            create: [
              {
                organizationId: bdOrg.id,
                role: "USER",
                content: qa.q,
              },
              {
                organizationId: bdOrg.id,
                role: "ASSISTANT",
                content: qa.a,
                sources: [{ type: "database", label: qa.sourceLabel }],
                tokensUsed: 180 + i * 15,
              },
            ],
          },
        },
      });
    }
  }

  // ==========================================
  // 6. SECONDARY US ORGANIZATION SAMPLE DATA (usOrg)
  // ==========================================
  const usSupplierCount = await prisma.supplier.count({ where: { organizationId: usOrg.id } });
  if (usSupplierCount < 3) {
    await prisma.supplier.createMany({
      data: [
        { organizationId: usOrg.id, name: "Midwest Hardware Supply Inc.", company: "Midwest Hardware Inc.", email: "orders@midwesthardware.us", phone: "+13125550144", country: "United States", city: "Chicago", state: "IL", zipCode: "60607", paymentTerms: "Net 15" },
        { organizationId: usOrg.id, name: "Sunbelt Packaging West", company: "Sunbelt Corp.", email: "sales@sunbeltpack.us", phone: "+16025550181", country: "United States", city: "Phoenix", state: "AZ", zipCode: "85004", paymentTerms: "Net 30" },
        { organizationId: usOrg.id, name: "Northeast Logistics Gear", company: "NE Gear LLC", email: "b2b@negear.us", phone: "+19735550122", country: "United States", city: "Newark", state: "NJ", zipCode: "07102", paymentTerms: "Net 30" },
      ],
    });
  }

  const usCatCount = await prisma.category.count({ where: { organizationId: usOrg.id } });
  if (usCatCount === 0) {
    const usCat = await prisma.category.create({
      data: {
        organizationId: usOrg.id,
        name: "Fulfillment Hardware",
        slug: "fulfillment-hardware",
        description: "Barcode scanners, racking, and shipping supplies",
      },
    });
    const usWh = await prisma.warehouse.create({
      data: {
        organizationId: usOrg.id,
        name: "Los Angeles Harbor Hub",
        code: "LAX-01",
        location: "Port Corridor",
        city: "Los Angeles",
        country: "United States",
        managerName: "Daniel Carter",
        managerPhone: "+13105550107",
        capacity: 40000,
      },
    });
    const usCust = await prisma.customer.create({
      data: {
        organizationId: usOrg.id,
        name: "Sierra Retail Partners",
        company: "Sierra Retail LLC",
        email: "ap@sierraretail.us",
        phone: "+14155550199",
        country: "United States",
        city: "San Francisco",
        state: "CA",
        zipCode: "94107",
      },
    });
    const usProd = await prisma.product.create({
      data: {
        organizationId: usOrg.id,
        categoryId: usCat.id,
        name: "Thermal Shipping Label 4x6 Case",
        sku: "US-LBL-4X6",
        unit: "box",
        costPrice: toPrismaDecimal(28),
        sellingPrice: toPrismaDecimal(44),
        minStockLevel: 50,
      },
    });
    await prisma.inventory.create({
      data: {
        organizationId: usOrg.id,
        productId: usProd.id,
        warehouseId: usWh.id,
        quantity: 220,
      },
    });
    await prisma.salesOrder.create({
      data: {
        organizationId: usOrg.id,
        orderNumber: "SO-US-202612-001",
        customerId: usCust.id,
        warehouseId: usWh.id,
        status: "CONFIRMED",
        paymentStatus: "PAID",
        currency: "USD",
        subtotal: toPrismaDecimal(2200),
        discountAmount: toPrismaDecimal(0),
        taxRate: toPrismaDecimal(8.25),
        taxAmount: toPrismaDecimal(181.5),
        shippingCost: toPrismaDecimal(75),
        grandTotal: toPrismaDecimal(2456.5),
        paidAmount: toPrismaDecimal(2456.5),
        stockDeducted: true,
        createdById: ownerUser.id,
        items: {
          create: [
            {
              productId: usProd.id,
              quantity: 50,
              unitPrice: toPrismaDecimal(44),
              totalPrice: toPrismaDecimal(2200),
            },
          ],
        },
      },
    });
    await prisma.transaction.create({
      data: {
        organizationId: usOrg.id,
        type: "INCOME",
        category: "Sales Revenue",
        amount: toPrismaDecimal(2456.5),
        currency: "USD",
        paymentMethod: "STRIPE",
        status: "COMPLETED",
        reference: "STRIPE-PI-99012",
        description: "US Fulfillment order SO-US-202612-001",
        createdById: ownerUser.id,
      },
    });
  }

  // Print table counts verification
  const counts = {
    user: await prisma.user.count(),
    session: await prisma.session.count(),
    account: await prisma.account.count(),
    verification: await prisma.verification.count(),
    organizations: await prisma.organization.count(),
    organization_members: await prisma.organizationMember.count(),
    invitations: await prisma.invitation.count(),
    suppliers: await prisma.supplier.count(),
    customers: await prisma.customer.count(),
    categories: await prisma.category.count(),
    products: await prisma.product.count(),
    warehouses: await prisma.warehouse.count(),
    inventories: await prisma.inventory.count(),
    stock_movements: await prisma.stockMovement.count(),
    purchase_orders: await prisma.purchaseOrder.count(),
    purchase_order_items: await prisma.purchaseOrderItem.count(),
    sales_orders: await prisma.salesOrder.count(),
    sales_order_items: await prisma.salesOrderItem.count(),
    shipments: await prisma.shipment.count(),
    transactions: await prisma.transaction.count(),
    activity_logs: await prisma.activityLog.count(),
    notifications: await prisma.notification.count(),
    documents: await prisma.document.count(),
    document_chunks: await prisma.documentChunk.count(),
    ai_conversations: await prisma.aIConversation.count(),
    ai_messages: await prisma.aIMessage.count(),
  };

  console.log("Database table row counts:", counts);
  console.log("Tradora seed completed successfully!");
  console.log(`Seeded Owner Account: ${ownerUser.email}`);
  console.log(`Seeded Manager Account: ${managerUser.email}`);
}

seed()
  .catch((err) => {
    console.error("Seed error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
