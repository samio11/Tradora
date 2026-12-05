import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";
import app from "../../src/app";
import prisma from "../../src/app/config/prisma";

const uniqueTag = Date.now().toString(36);
const userAEmail = `test-owner-a-${uniqueTag}@tradora.test`;
const userBEmail = `test-owner-b-${uniqueTag}@tradora.test`;
const staffEmail = `test-staff-${uniqueTag}@tradora.test`;
const password = "TestPassword@123";

let cookieA: string[] = [];
let cookieB: string[] = [];
let cookieStaff: string[] = [];

let orgAId = "";
let orgBId = "";
let supplierId = "";
let customerId = "";
let categoryId = "";
let productId = "";
let warehouse1Id = "";
let warehouse2Id = "";
let poId = "";
let poItemId = "";
let soId = "";
let shipmentId = "";
let documentId = "";
let inviteToken = "";

const createdUserIds: string[] = [];
const createdOrgIds: string[] = [];

describe("Tradora Backend Integration Suite (PostgreSQL + Better Auth + Multi-Tenant)", () => {
  afterAll(async () => {
    try {
      if (createdOrgIds.length > 0) {
        await prisma.shipment.deleteMany({ where: { organizationId: { in: createdOrgIds } } });
        await prisma.transaction.deleteMany({ where: { organizationId: { in: createdOrgIds } } });
        await prisma.salesOrder.deleteMany({ where: { organizationId: { in: createdOrgIds } } });
        await prisma.purchaseOrder.deleteMany({ where: { organizationId: { in: createdOrgIds } } });
        await prisma.stockMovement.deleteMany({ where: { organizationId: { in: createdOrgIds } } });
        await prisma.inventory.deleteMany({ where: { organizationId: { in: createdOrgIds } } });
        await prisma.document.deleteMany({ where: { organizationId: { in: createdOrgIds } } });
        await prisma.aIConversation.deleteMany({ where: { organizationId: { in: createdOrgIds } } });
        await prisma.organization.deleteMany({ where: { id: { in: createdOrgIds } } });
      }
      if (createdUserIds.length > 0) {
        await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
      }
    } finally {
      await prisma.$disconnect();
    }
  });

  it("returns health check, swagger JSON, and proper 404 for unknown routes", async () => {
    const healthRes = await request(app).get("/health");
    expect(healthRes.status).toBe(200);
    expect(healthRes.body.success).toBe(true);
    expect(healthRes.body.dependencies.database).toBe("up");

    const docsRes = await request(app).get("/api/docs.json");
    expect(docsRes.status).toBe(200);
    expect(docsRes.body.openapi).toBe("3.0.3");

    const notFoundRes = await request(app).get("/api/v1/does-not-exist");
    expect(notFoundRes.status).toBe(404);
    expect(notFoundRes.body.success).toBe(false);
  });

  it("registers and logs in users via Better Auth and returns /auth/me", async () => {
    const regA = await request(app).post("/api/v1/auth/register").send({
      name: "Owner A",
      email: userAEmail,
      password,
      preferredLanguage: "en",
    });
    expect(regA.status).toBe(201);
    expect(regA.body.data.user.email).toBe(userAEmail);
    createdUserIds.push(regA.body.data.user.id);
    cookieA = regA.headers["set-cookie"] as unknown as string[];
    expect(cookieA?.length).toBeGreaterThan(0);

    const regB = await request(app).post("/api/v1/auth/register").send({
      name: "Owner B",
      email: userBEmail,
      password,
    });
    expect(regB.status).toBe(201);
    createdUserIds.push(regB.body.data.user.id);
    cookieB = regB.headers["set-cookie"] as unknown as string[];

    const regStaff = await request(app).post("/api/v1/auth/register").send({
      name: "Staff User",
      email: staffEmail,
      password,
    });
    expect(regStaff.status).toBe(201);
    createdUserIds.push(regStaff.body.data.user.id);
    cookieStaff = regStaff.headers["set-cookie"] as unknown as string[];

    const meRes = await request(app).get("/api/v1/auth/me").set("Cookie", cookieA);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe(userAEmail);

    const unauthRes = await request(app).get("/api/v1/auth/me");
    expect(unauthRes.status).toBe(401);
  });

  it("creates BD and US organizations and enforces strict tenant isolation", async () => {
    const createOrgARes = await request(app)
      .post("/api/v1/organizations")
      .set("Cookie", cookieA)
      .send({
        name: `BD Supply Org ${uniqueTag}`,
        businessType: "Distribution",
        country: "Bangladesh",
        currency: "BDT",
        defaultTaxRate: 5,
      });
    expect(createOrgARes.status).toBe(201);
    orgAId = createOrgARes.body.data.id;
    createdOrgIds.push(orgAId);
    expect(createOrgARes.body.data.currency).toBe("BDT");

    const createOrgBRes = await request(app)
      .post("/api/v1/organizations")
      .set("Cookie", cookieB)
      .send({
        name: `US Supply Org ${uniqueTag}`,
        businessType: "Fulfillment",
        country: "United States",
        currency: "USD",
        timezone: "America/New_York",
      });
    expect(createOrgBRes.status).toBe(201);
    orgBId = createOrgBRes.body.data.id;
    createdOrgIds.push(orgBId);
    expect(createOrgBRes.body.data.currency).toBe("USD");

    // Cross-tenant access attempt: User B tries to use Org A header
    const crossTenantRes = await request(app)
      .get("/api/v1/suppliers")
      .set("Cookie", cookieB)
      .set("x-organization-id", orgAId);
    expect(crossTenantRes.status).toBe(403);
  });

  it("invites a STAFF member, accepts invitation, and enforces RBAC", async () => {
    const inviteRes = await request(app)
      .post("/api/v1/users/invitations")
      .set("Cookie", cookieA)
      .set("x-organization-id", orgAId)
      .send({ email: staffEmail, role: "STAFF" });
    expect(inviteRes.status).toBe(201);
    inviteToken = inviteRes.body.data.token;

    const acceptRes = await request(app)
      .post("/api/v1/users/invitations/accept")
      .set("Cookie", cookieStaff)
      .send({ token: inviteToken });
    expect(acceptRes.status).toBe(200);

    // STAFF should be allowed to read suppliers, but forbidden from deleting suppliers
    const staffReadRes = await request(app)
      .get("/api/v1/suppliers")
      .set("Cookie", cookieStaff)
      .set("x-organization-id", orgAId);
    expect(staffReadRes.status).toBe(200);

    const staffInviteRes = await request(app)
      .post("/api/v1/users/invitations")
      .set("Cookie", cookieStaff)
      .set("x-organization-id", orgAId)
      .send({ email: "someone@example.com", role: "ADMIN" });
    expect(staffInviteRes.status).toBe(403);
  });

  it("creates suppliers, customers, categories, products, warehouses & validates input", async () => {
    const badSupplier = await request(app)
      .post("/api/v1/suppliers")
      .set("Cookie", cookieA)
      .set("x-organization-id", orgAId)
      .send({ name: "A" });
    expect(badSupplier.status).toBe(400);

    const supRes = await request(app)
      .post("/api/v1/suppliers")
      .set("Cookie", cookieA)
      .set("x-organization-id", orgAId)
      .send({
        name: "Dhaka Yarn Co.",
        company: "Dhaka Yarn Ltd",
        country: "Bangladesh",
        phone: "+8801711111111",
        paymentTerms: "Net 30",
      });
    expect(supRes.status).toBe(201);
    supplierId = supRes.body.data.id;

    // Org B cannot fetch Org A's supplier
    const isolatedSupRes = await request(app)
      .get(`/api/v1/suppliers/${supplierId}`)
      .set("Cookie", cookieB)
      .set("x-organization-id", orgBId);
    expect(isolatedSupRes.status).toBe(404);

    const custRes = await request(app)
      .post("/api/v1/customers")
      .set("Cookie", cookieA)
      .set("x-organization-id", orgAId)
      .send({
        name: "Bengal Retail",
        country: "Bangladesh",
        phone: "+8801811111111",
      });
    expect(custRes.status).toBe(201);
    customerId = custRes.body.data.id;

    const catRes = await request(app)
      .post("/api/v1/categories")
      .set("Cookie", cookieA)
      .set("x-organization-id", orgAId)
      .send({ name: "Textiles" });
    expect(catRes.status).toBe(201);
    categoryId = catRes.body.data.id;

    const prodRes = await request(app)
      .post("/api/v1/products")
      .set("Cookie", cookieA)
      .set("x-organization-id", orgAId)
      .send({
        name: "Premium Cotton Roll",
        sku: `COT-${uniqueTag}`,
        categoryId,
        unit: "roll",
        costPrice: 100.5,
        sellingPrice: 150.75,
        minStockLevel: 15,
      });
    expect(prodRes.status).toBe(201);
    productId = prodRes.body.data.id;

    const wh1Res = await request(app)
      .post("/api/v1/warehouses")
      .set("Cookie", cookieA)
      .set("x-organization-id", orgAId)
      .send({ name: "Dhaka Main", code: `DHK-${uniqueTag}`.toUpperCase(), country: "Bangladesh" });
    expect(wh1Res.status).toBe(201);
    warehouse1Id = wh1Res.body.data.id;

    const wh2Res = await request(app)
      .post("/api/v1/warehouses")
      .set("Cookie", cookieA)
      .set("x-organization-id", orgAId)
      .send({ name: "CTG Hub", code: `CTG-${uniqueTag}`.toUpperCase(), country: "Bangladesh" });
    expect(wh2Res.status).toBe(201);
    warehouse2Id = wh2Res.body.data.id;

    // STAFF cannot delete supplier
    const staffDelSup = await request(app)
      .delete(`/api/v1/suppliers/${supplierId}`)
      .set("Cookie", cookieStaff)
      .set("x-organization-id", orgAId);
    expect(staffDelSup.status).toBe(403);
  });

  it("handles inventory adjustments, negative stock prevention, and warehouse transfers", async () => {
    const stockIn = await request(app)
      .post("/api/v1/inventory/adjustments")
      .set("Cookie", cookieA)
      .set("x-organization-id", orgAId)
      .send({
        productId,
        warehouseId: warehouse1Id,
        type: "STOCK_IN",
        quantity: 20,
        reason: "Initial stock",
      });
    expect(stockIn.status).toBe(201);
    expect(stockIn.body.data.inventory.quantity).toBe(20);

    // Attempt to deduct 50 when only 20 exist -> 400
    const negRes = await request(app)
      .post("/api/v1/inventory/adjustments")
      .set("Cookie", cookieA)
      .set("x-organization-id", orgAId)
      .send({
        productId,
        warehouseId: warehouse1Id,
        type: "STOCK_OUT",
        quantity: 50,
      });
    expect(negRes.status).toBe(400);

    // Transfer 5 units from wh1 to wh2
    const transferRes = await request(app)
      .post("/api/v1/inventory/transfers")
      .set("Cookie", cookieA)
      .set("x-organization-id", orgAId)
      .send({
        productId,
        fromWarehouseId: warehouse1Id,
        toWarehouseId: warehouse2Id,
        quantity: 5,
      });
    expect(transferRes.status).toBe(201);
    expect(transferRes.body.data.source.quantity).toBe(15);
    expect(transferRes.body.data.destination.quantity).toBe(5);
  });

  it("creates and receives a Purchase Order and updates inventory + transactions", async () => {
    const poRes = await request(app)
      .post("/api/v1/purchase-orders")
      .set("Cookie", cookieA)
      .set("x-organization-id", orgAId)
      .send({
        supplierId,
        warehouseId: warehouse1Id,
        status: "ORDERED",
        shippingCost: 50,
        items: [{ productId, quantity: 10, unitPrice: 100 }],
      });
    expect(poRes.status).toBe(201);
    poId = poRes.body.data.id;
    poItemId = poRes.body.data.items[0].id;
    // subtotal = 1000, tax 5% = 50, shipping = 50 => grandTotal = 1100.00
    expect(poRes.body.data.grandTotal).toBe("1100");

    // Partial receive 6 units
    const partReceive = await request(app)
      .post(`/api/v1/purchase-orders/${poId}/receive`)
      .set("Cookie", cookieA)
      .set("x-organization-id", orgAId)
      .send({
        items: [{ itemId: poItemId, quantityReceived: 6 }],
        recordExpense: true,
        paymentMethod: "BKASH",
      });
    expect(partReceive.status).toBe(200);
    expect(partReceive.body.data.status).toBe("PARTIALLY_RECEIVED");

    // Remaining receive 4 units
    const fullReceive = await request(app)
      .post(`/api/v1/purchase-orders/${poId}/receive`)
      .set("Cookie", cookieA)
      .set("x-organization-id", orgAId)
      .send({
        items: [{ itemId: poItemId, quantityReceived: 4 }],
      });
    expect(fullReceive.status).toBe(200);
    expect(fullReceive.body.data.status).toBe("RECEIVED");

    // wh1 had 15 + 10 = 25 units
    const invRes = await request(app)
      .get(`/api/v1/inventory?warehouseId=${warehouse1Id}&productId=${productId}`)
      .set("Cookie", cookieA)
      .set("x-organization-id", orgAId);
    expect(invRes.status).toBe(200);
    expect(invRes.body.data[0].quantity).toBe(25);
  });

  it("creates Sales Order, prevents duplicate stock deduction, and tracks Shipments", async () => {
    const soRes = await request(app)
      .post("/api/v1/sales-orders")
      .set("Cookie", cookieA)
      .set("x-organization-id", orgAId)
      .send({
        customerId,
        warehouseId: warehouse1Id,
        status: "DRAFT",
        discountAmount: 20,
        shippingCost: 30,
        items: [{ productId, quantity: 5, unitPrice: 150 }],
      });
    expect(soRes.status).toBe(201);
    soId = soRes.body.data.id;
    expect(soRes.body.data.stockDeducted).toBe(false);

    // Confirm order -> deducts 5 units from wh1 (25 -> 20)
    const confirmRes = await request(app)
      .patch(`/api/v1/sales-orders/${soId}`)
      .set("Cookie", cookieA)
      .set("x-organization-id", orgAId)
      .send({ status: "CONFIRMED", paymentAmount: 400, paymentMethod: "BKASH" });
    expect(confirmRes.status).toBe(200);
    expect(confirmRes.body.data.stockDeducted).toBe(true);
    expect(confirmRes.body.data.paymentStatus).toBe("PARTIAL");

    // Move to PROCESSING -> must NOT deduct stock a second time
    const processRes = await request(app)
      .patch(`/api/v1/sales-orders/${soId}`)
      .set("Cookie", cookieA)
      .set("x-organization-id", orgAId)
      .send({ status: "PROCESSING" });
    expect(processRes.status).toBe(200);

    const invCheck = await request(app)
      .get(`/api/v1/inventory?warehouseId=${warehouse1Id}&productId=${productId}`)
      .set("Cookie", cookieA)
      .set("x-organization-id", orgAId);
    expect(invCheck.body.data[0].quantity).toBe(20);

    // Create Shipment & update to DELIVERED
    const shpRes = await request(app)
      .post("/api/v1/shipments")
      .set("Cookie", cookieA)
      .set("x-organization-id", orgAId)
      .send({
        salesOrderId: soId,
        warehouseId: warehouse1Id,
        carrier: "Pathao Courier",
        trackingNumber: `TRK-${uniqueTag}`,
        shippingCost: 30,
      });
    expect(shpRes.status).toBe(201);
    shipmentId = shpRes.body.data.id;

    const deliverRes = await request(app)
      .patch(`/api/v1/shipments/${shipmentId}`)
      .set("Cookie", cookieA)
      .set("x-organization-id", orgAId)
      .send({ status: "DELIVERED", location: "Dhaka Gulshan", note: "Signed by recipient" });
    expect(deliverRes.status).toBe(200);
    expect(deliverRes.body.data.trackingEvents.length).toBe(2);

    const soAfterDelivery = await request(app)
      .get(`/api/v1/sales-orders/${soId}`)
      .set("Cookie", cookieA)
      .set("x-organization-id", orgAId);
    expect(soAfterDelivery.body.data.status).toBe("DELIVERED");
  });

  it("provides financial summaries, procurement insights, and dashboard analytics", async () => {
    const summaryRes = await request(app)
      .get("/api/v1/transactions/summary")
      .set("Cookie", cookieA)
      .set("x-organization-id", orgAId);
    expect(summaryRes.status).toBe(200);
    expect(summaryRes.body.data.totalIncome).toBe("400.00");
    expect(summaryRes.body.data.totalExpense).toBe("600.00");

    const dashRes = await request(app)
      .get("/api/v1/analytics/dashboard")
      .set("Cookie", cookieA)
      .set("x-organization-id", orgAId);
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.data.kpis.totalProducts).toBe(1);
    expect(dashRes.body.data.kpis.totalSuppliers).toBe(1);
    expect(dashRes.body.data.kpis.totalCustomers).toBe(1);

    const procRes = await request(app)
      .get("/api/v1/procurement/supplier-performance")
      .set("Cookie", cookieA)
      .set("x-organization-id", orgAId);
    expect(procRes.status).toBe(200);
    expect(procRes.body.data.length).toBe(1);
  });

  it("uploads, embeds in pgvector, reprocesses, queries via RAG chat with tenant isolation, and deletes", async () => {
    const uploadRes = await request(app)
      .post("/api/v1/ai/documents")
      .set("Cookie", cookieA)
      .set("x-organization-id", orgAId)
      .field("title", "Supplier Contract Terms")
      .attach(
        "file",
        Buffer.from(
          "Supplier Agreement Clause XZ-99: Dhaka Yarn Co provides Net 30 payment terms, a 14-day return warranty on defective cotton rolls, a late penalty fee of 2.5% per delayed week, and a minimum order quantity of 500 units."
        ),
        { filename: "contract.txt", contentType: "text/plain" }
      );
    expect(uploadRes.status).toBe(201);
    documentId = uploadRes.body.data.id;
    expect(uploadRes.body.data.status).toBe("PROCESSED");
    expect(uploadRes.body.data.chunkCount).toBeGreaterThanOrEqual(1);

    // Verify pgvector embedding was actually stored in PostgreSQL
    const vectorRows = await prisma.$queryRawUnsafe<Array<{ dims: number }>>(
      `SELECT vector_dims(embedding)::int AS dims FROM document_chunks WHERE "documentId" = $1 AND embedding IS NOT NULL`,
      documentId
    );
    expect(vectorRows.length).toBeGreaterThanOrEqual(1);
    expect(vectorRows[0].dims).toBeGreaterThan(0);

    // Reprocess document
    const reprocessRes = await request(app)
      .post(`/api/v1/ai/documents/${documentId}/reprocess`)
      .set("Cookie", cookieA)
      .set("x-organization-id", orgAId);
    expect(reprocessRes.status).toBe(200);
    expect(reprocessRes.body.data.status).toBe("PROCESSED");

    // Org A queries RAG assistant about uploaded document
    const chatResA = await request(app)
      .post("/api/v1/ai/chat")
      .set("Cookie", cookieA)
      .set("x-organization-id", orgAId)
      .send({
        question: "What is the late penalty fee and minimum order quantity in Clause XZ-99?",
      });
    expect(chatResA.status).toBe(200);
    const answerA = String(chatResA.body.data.answer);
    expect(answerA).toMatch(/2\.5%/);
    expect(answerA).toMatch(/500/);
    const docSourcesA = (chatResA.body.data.sources as Array<{ type: string; documentId?: string }>).filter(
      (s) => s.type === "document"
    );
    expect(docSourcesA.some((s) => s.documentId === documentId)).toBe(true);

    const conversationId = chatResA.body.data.conversationId;
    const convRes = await request(app)
      .get(`/api/v1/ai/conversations/${conversationId}`)
      .set("Cookie", cookieA)
      .set("x-organization-id", orgAId);
    expect(convRes.status).toBe(200);
    expect(convRes.body.data.messages.length).toBe(2);

    // Org B cannot see Org A's document or retrieve its chunks in RAG chat
    const orgBDocs = await request(app)
      .get("/api/v1/ai/documents")
      .set("Cookie", cookieB)
      .set("x-organization-id", orgBId);
    expect(orgBDocs.status).toBe(200);
    expect(orgBDocs.body.data.length).toBe(0);

    const chatResB = await request(app)
      .post("/api/v1/ai/chat")
      .set("Cookie", cookieB)
      .set("x-organization-id", orgBId)
      .send({
        question: "What does Clause XZ-99 say about penalty fee?",
      });
    expect(chatResB.status).toBe(200);
    const docSourcesB = (chatResB.body.data.sources as Array<{ type: string; documentId?: string }>).filter(
      (s) => s.type === "document"
    );
    expect(docSourcesB.length).toBe(0);

    const delConv = await request(app)
      .delete(`/api/v1/ai/conversations/${conversationId}`)
      .set("Cookie", cookieA)
      .set("x-organization-id", orgAId);
    expect(delConv.status).toBe(200);

    const delDoc = await request(app)
      .delete(`/api/v1/ai/documents/${documentId}`)
      .set("Cookie", cookieA)
      .set("x-organization-id", orgAId);
    expect(delDoc.status).toBe(200);
  });
});
