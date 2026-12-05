import { PrismaClient } from "@prisma/client";
import { auth } from "../src/app/config/auth";
import config from "../src/app/config";
import { toPrismaDecimal } from "../src/shared/helpers/decimal.helper";

const prisma = new PrismaClient();

async function ensureSeedUser(params: {
  name: string;
  email: string;
  password: string;
  preferredLanguage?: string;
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

  await prisma.user.update({
    where: { id: created.id },
    data: { emailVerified: true },
  });

  return created;
}

async function seed() {
  console.log("Seeding Tradora database...");

  const ownerUser = await ensureSeedUser({
    name: "Samio Hasan",
    email: config.SUPER_ADMIN_EMAIL || "owner@tradora.app",
    password: config.SUPER_ADMIN_PASSWORD || "Tradora@123",
    preferredLanguage: "en",
  });

  const managerUser = await ensureSeedUser({
    name: "Nadia Rahman",
    email: "manager@tradora.app",
    password: "Manager@123",
    preferredLanguage: "bn",
  });

  // 1. Bangladesh Organization (BDT)
  let bdOrg = await prisma.organization.findUnique({
    where: { slug: "dhaka-textile-supply" },
  });

  if (!bdOrg) {
    bdOrg = await prisma.organization.create({
      data: {
        name: "Dhaka Textile & Supply Co.",
        slug: "dhaka-textile-supply",
        businessType: "Wholesale & Distribution",
        country: "Bangladesh",
        address: "House 42, Road 11, Banani",
        city: "Dhaka",
        zipCode: "1213",
        phone: "+8801711000001",
        email: "ops@dhakatextile.bd",
        currency: "BDT",
        timezone: "Asia/Dhaka",
        defaultTaxRate: toPrismaDecimal(7.5),
        allowNegativeStock: false,
      },
    });

    await prisma.organizationMember.createMany({
      data: [
        { organizationId: bdOrg.id, userId: ownerUser.id, role: "OWNER" },
        { organizationId: bdOrg.id, userId: managerUser.id, role: "MANAGER" },
      ],
    });

    await prisma.user.update({
      where: { id: ownerUser.id },
      data: { activeOrganizationId: bdOrg.id },
    });

    const catFabrics = await prisma.category.create({
      data: {
        organizationId: bdOrg.id,
        name: "Industrial Fabrics",
        slug: "industrial-fabrics",
        description: "Cotton, denim, and knit rolls for garment supply",
      },
    });

    const catPackaging = await prisma.category.create({
      data: {
        organizationId: bdOrg.id,
        name: "Export Packaging",
        slug: "export-packaging",
        description: "Corrugated cartons and poly bags",
      },
    });

    const whDhaka = await prisma.warehouse.create({
      data: {
        organizationId: bdOrg.id,
        name: "Dhaka Central Hub",
        code: "DHK-01",
        location: "Tejgaon Industrial Area",
        city: "Dhaka",
        country: "Bangladesh",
        managerName: "Kamrul Islam",
        managerPhone: "+8801811000011",
        capacity: 50000,
      },
    });

    const whCtg = await prisma.warehouse.create({
      data: {
        organizationId: bdOrg.id,
        name: "Chattogram Port Depot",
        code: "CTG-01",
        location: "Agrabad Commercial Area",
        city: "Chattogram",
        country: "Bangladesh",
        managerName: "Farhan Ahmed",
        managerPhone: "+8801911000022",
        capacity: 35000,
      },
    });

    const supplierBd = await prisma.supplier.create({
      data: {
        organizationId: bdOrg.id,
        name: "Gazipur Spinning Mills Ltd.",
        company: "Gazipur Spinning Group",
        email: "sales@gazipurmills.bd",
        phone: "+8801712000100",
        country: "Bangladesh",
        city: "Gazipur",
        contactPerson: "Tariq Mahmud",
        registrationNumber: "BIN-BD-889120",
        paymentTerms: "Net 30",
      },
    });

    const customerBd = await prisma.customer.create({
      data: {
        organizationId: bdOrg.id,
        name: "Apex Apparels Dhaka",
        company: "Apex Apparels Ltd.",
        email: "procurement@apexbd.com",
        phone: "+8801715000200",
        country: "Bangladesh",
        city: "Dhaka",
        address: "Plot 19, Uttara Sector 7",
      },
    });

    const prodCotton = await prisma.product.create({
      data: {
        organizationId: bdOrg.id,
        categoryId: catFabrics.id,
        name: "Combed Cotton Yarn 30s",
        sku: "FAB-COT-30S",
        barcode: "880100010001",
        unit: "kg",
        costPrice: toPrismaDecimal(340),
        sellingPrice: toPrismaDecimal(425),
        minStockLevel: 100,
      },
    });

    const prodCarton = await prisma.product.create({
      data: {
        organizationId: bdOrg.id,
        categoryId: catPackaging.id,
        name: "5-Ply Export Master Carton",
        sku: "PKG-CTN-5PLY",
        barcode: "880100010002",
        unit: "pcs",
        costPrice: toPrismaDecimal(85),
        sellingPrice: toPrismaDecimal(120),
        minStockLevel: 250,
      },
    });

    await prisma.inventory.createMany({
      data: [
        {
          organizationId: bdOrg.id,
          productId: prodCotton.id,
          warehouseId: whDhaka.id,
          quantity: 450,
        },
        {
          organizationId: bdOrg.id,
          productId: prodCotton.id,
          warehouseId: whCtg.id,
          quantity: 120,
        },
        {
          organizationId: bdOrg.id,
          productId: prodCarton.id,
          warehouseId: whDhaka.id,
          quantity: 180, // intentionally low stock (< 250)
        },
      ],
    });

    const po = await prisma.purchaseOrder.create({
      data: {
        organizationId: bdOrg.id,
        orderNumber: "PO-20261205-SEED01",
        supplierId: supplierBd.id,
        warehouseId: whDhaka.id,
        status: "ORDERED",
        currency: "BDT",
        subtotal: toPrismaDecimal(170000),
        taxRate: toPrismaDecimal(7.5),
        taxAmount: toPrismaDecimal(12750),
        shippingCost: toPrismaDecimal(2500),
        grandTotal: toPrismaDecimal(185250),
        expectedDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
        createdById: ownerUser.id,
        items: {
          create: [
            {
              productId: prodCotton.id,
              quantity: 500,
              unitPrice: toPrismaDecimal(340),
              totalPrice: toPrismaDecimal(170000),
            },
          ],
        },
      },
    });

    const so = await prisma.salesOrder.create({
      data: {
        organizationId: bdOrg.id,
        orderNumber: "SO-20261205-SEED01",
        customerId: customerBd.id,
        warehouseId: whDhaka.id,
        status: "CONFIRMED",
        paymentStatus: "PAID",
        currency: "BDT",
        subtotal: toPrismaDecimal(85000),
        discountAmount: toPrismaDecimal(0),
        taxRate: toPrismaDecimal(7.5),
        taxAmount: toPrismaDecimal(6375),
        shippingCost: toPrismaDecimal(1200),
        grandTotal: toPrismaDecimal(92575),
        paidAmount: toPrismaDecimal(92575),
        stockDeducted: true,
        createdById: ownerUser.id,
        items: {
          create: [
            {
              productId: prodCotton.id,
              quantity: 200,
              unitPrice: toPrismaDecimal(425),
              totalPrice: toPrismaDecimal(85000),
            },
          ],
        },
      },
    });

    await prisma.shipment.create({
      data: {
        organizationId: bdOrg.id,
        shipmentNumber: "SHP-20261205-SEED01",
        salesOrderId: so.id,
        warehouseId: whDhaka.id,
        carrier: "Steadfast Logistics BD",
        trackingNumber: "SF-BD-994821",
        shippingCost: toPrismaDecimal(1200),
        status: "IN_TRANSIT",
        estimatedDeliveryDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
        trackingEvents: [
          {
            status: "PENDING",
            location: "Dhaka Central Hub",
            note: "Shipment scheduled",
            timestamp: new Date(Date.now() - 86400000).toISOString(),
          },
          {
            status: "IN_TRANSIT",
            location: "Uttara Distribution Point",
            note: "Dispatched via Steadfast truck",
            timestamp: new Date().toISOString(),
          },
        ],
        createdById: ownerUser.id,
      },
    });

    await prisma.transaction.createMany({
      data: [
        {
          organizationId: bdOrg.id,
          type: "INCOME",
          category: "Sales Revenue",
          amount: toPrismaDecimal(92575),
          currency: "BDT",
          paymentMethod: "BKASH",
          status: "COMPLETED",
          salesOrderId: so.id,
          reference: "BKASH-TRX-78231",
          description: "Payment received for SO-20261205-SEED01",
          createdById: ownerUser.id,
        },
        {
          organizationId: bdOrg.id,
          type: "EXPENSE",
          category: "Procurement",
          amount: toPrismaDecimal(45000),
          currency: "BDT",
          paymentMethod: "BANK_TRANSFER",
          status: "COMPLETED",
          purchaseOrderId: po.id,
          reference: "DBBL-ADV-1102",
          description: "Advance payment to Gazipur Spinning Mills",
          createdById: ownerUser.id,
        },
      ],
    });
  }

  // 2. USA Organization (USD)
  let usOrg = await prisma.organization.findUnique({
    where: { slug: "pacific-supply-usa" },
  });

  if (!usOrg) {
    usOrg = await prisma.organization.create({
      data: {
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
        defaultTaxRate: toPrismaDecimal(8.25),
        allowNegativeStock: false,
      },
    });

    await prisma.organizationMember.create({
      data: { organizationId: usOrg.id, userId: ownerUser.id, role: "OWNER" },
    });

    await prisma.supplier.create({
      data: {
        organizationId: usOrg.id,
        name: "Midwest Hardware Supply Inc.",
        company: "Midwest Hardware Inc.",
        email: "orders@midwesthardware.us",
        phone: "+13125550144",
        country: "United States",
        city: "Chicago",
        state: "IL",
        zipCode: "60607",
        paymentTerms: "Net 15",
      },
    });
  }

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
