import swaggerJsdoc from "swagger-jsdoc";
import config from "./index.js";

const options: swaggerJsdoc.Options = {
  definition: {
    openapi: "3.0.3",
    info: {
      title: "Tradora Supply Chain Management SaaS API",
      version: "1.0.0",
      description:
        "Multi-Tenant AI-Powered Supply Chain Management SaaS backend supporting Bangladesh (BDT) and USA (USD) operations, Better Auth, Prisma/PostgreSQL + pgvector RAG, and Redis caching.",
    },
    servers: [
      {
        url: `${config.BACKEND_URL}/api/v1`,
        description: "Primary API v1 Server",
      },
    ],
    tags: [
      { name: "Auth", description: "Authentication, sessions & Better Auth endpoints" },
      { name: "Organizations", description: "Multi-tenant organization management & switching" },
      { name: "Users", description: "User profile, team invitations & RBAC members" },
      { name: "Suppliers", description: "Bangladesh & USA supplier management" },
      { name: "Customers", description: "Customer management & order history" },
      { name: "Categories", description: "Product categories" },
      { name: "Products", description: "Product catalog & Cloudinary images" },
      { name: "Warehouses", description: "Multi-warehouse management" },
      { name: "Inventory", description: "Stock levels, adjustments, transfers, valuation & alerts" },
      { name: "Procurement", description: "Reorder suggestions & supplier performance" },
      { name: "Purchase Orders", description: "Purchase order lifecycle & receiving" },
      { name: "Sales Orders", description: "Sales order lifecycle & atomic stock deduction" },
      { name: "Shipments", description: "Shipment & delivery tracking timeline" },
      { name: "Transactions", description: "Income, expenses & BD/US payment methods" },
      { name: "Analytics", description: "Dashboard KPIs, charts, activity logs & notifications" },
      { name: "AI Assistant", description: "RAG chat, pgvector document KB & controlled DB tools" },
    ],
    components: {
      securitySchemes: {
        cookieAuth: {
          type: "apiKey",
          in: "cookie",
          name: "better-auth.session_token",
        },
        organizationHeader: {
          type: "apiKey",
          in: "header",
          name: "x-organization-id",
          description: "Active Organization ID for multi-tenant isolation",
        },
      },
    },
    security: [{ cookieAuth: [], organizationHeader: [] }],
    paths: {
      "/organizations": {
        get: { tags: ["Organizations"], summary: "List organizations", responses: { "200": { description: "OK" } } },
        post: { tags: ["Organizations"], summary: "Create organization", responses: { "201": { description: "Created" } } },
      },
      "/organizations/{id}": {
        get: { tags: ["Organizations"], summary: "Get organization details", responses: { "200": { description: "OK" } } },
        patch: { tags: ["Organizations"], summary: "Update organization", responses: { "200": { description: "OK" } } },
        delete: { tags: ["Organizations"], summary: "Archive organization (OWNER only)", responses: { "200": { description: "Archived" } } },
      },
      "/suppliers": {
        get: { tags: ["Suppliers"], summary: "List suppliers", responses: { "200": { description: "OK" } } },
        post: { tags: ["Suppliers"], summary: "Create supplier", responses: { "201": { description: "Created" } } },
      },
      "/customers": {
        get: { tags: ["Customers"], summary: "List customers", responses: { "200": { description: "OK" } } },
        post: { tags: ["Customers"], summary: "Create customer", responses: { "201": { description: "Created" } } },
      },
      "/categories": {
        get: { tags: ["Categories"], summary: "List categories", responses: { "200": { description: "OK" } } },
        post: { tags: ["Categories"], summary: "Create category", responses: { "201": { description: "Created" } } },
      },
      "/products": {
        get: { tags: ["Products"], summary: "List products", responses: { "200": { description: "OK" } } },
        post: { tags: ["Products"], summary: "Create product", responses: { "201": { description: "Created" } } },
      },
      "/warehouses": {
        get: { tags: ["Warehouses"], summary: "List warehouses", responses: { "200": { description: "OK" } } },
        post: { tags: ["Warehouses"], summary: "Create warehouse", responses: { "201": { description: "Created" } } },
      },
      "/inventory": {
        get: { tags: ["Inventory"], summary: "List inventory across warehouses", responses: { "200": { description: "OK" } } },
      },
      "/inventory/adjustments": {
        post: { tags: ["Inventory"], summary: "Adjust stock (IN/OUT/ADJUSTMENT)", responses: { "201": { description: "Adjusted" } } },
      },
      "/inventory/transfers": {
        post: { tags: ["Inventory"], summary: "Transfer stock between warehouses", responses: { "201": { description: "Transferred" } } },
      },
      "/inventory/movements": {
        get: { tags: ["Inventory"], summary: "Stock movement audit history", responses: { "200": { description: "OK" } } },
      },
      "/procurement/reorder-suggestions": {
        get: { tags: ["Procurement"], summary: "Get low-stock reorder recommendations", responses: { "200": { description: "OK" } } },
      },
      "/purchase-orders": {
        get: { tags: ["Purchase Orders"], summary: "List purchase orders", responses: { "200": { description: "OK" } } },
        post: { tags: ["Purchase Orders"], summary: "Create purchase order", responses: { "201": { description: "Created" } } },
      },
      "/purchase-orders/{id}": {
        get: { tags: ["Purchase Orders"], summary: "Get purchase order details", responses: { "200": { description: "OK" } } },
        patch: { tags: ["Purchase Orders"], summary: "Update purchase order", responses: { "200": { description: "OK" } } },
        delete: { tags: ["Purchase Orders"], summary: "Delete draft/cancelled purchase order", responses: { "200": { description: "Deleted" } } },
      },
      "/purchase-orders/{id}/receive": {
        post: { tags: ["Purchase Orders"], summary: "Receive PO items into warehouse stock", responses: { "200": { description: "Received" } } },
      },
      "/sales-orders": {
        get: { tags: ["Sales Orders"], summary: "List sales orders", responses: { "200": { description: "OK" } } },
        post: { tags: ["Sales Orders"], summary: "Create sales order", responses: { "201": { description: "Created" } } },
      },
      "/sales-orders/{id}": {
        get: { tags: ["Sales Orders"], summary: "Get sales order details", responses: { "200": { description: "OK" } } },
        patch: { tags: ["Sales Orders"], summary: "Update sales order", responses: { "200": { description: "OK" } } },
        delete: { tags: ["Sales Orders"], summary: "Delete draft/cancelled sales order", responses: { "200": { description: "Deleted" } } },
      },
      "/shipments": {
        get: { tags: ["Shipments"], summary: "List shipments", responses: { "200": { description: "OK" } } },
        post: { tags: ["Shipments"], summary: "Create shipment", responses: { "201": { description: "Created" } } },
      },
      "/transactions": {
        get: { tags: ["Transactions"], summary: "List income and expense transactions", responses: { "200": { description: "OK" } } },
        post: { tags: ["Transactions"], summary: "Record income or expense", responses: { "201": { description: "Created" } } },
      },
      "/analytics/dashboard": {
        get: { tags: ["Analytics"], summary: "Get Redis-cached dashboard KPIs and charts", responses: { "200": { description: "OK" } } },
      },
      "/ai/chat": {
        post: { tags: ["AI Assistant"], summary: "Ask the RAG supply chain assistant", responses: { "200": { description: "OK" } } },
      },
      "/ai/documents": {
        get: { tags: ["AI Assistant"], summary: "List uploaded knowledge base documents", responses: { "200": { description: "OK" } } },
        post: { tags: ["AI Assistant"], summary: "Upload and embed a PDF/DOCX/TXT/CSV document", responses: { "201": { description: "Created" } } },
      },
      "/ai/documents/{id}/reprocess": {
        post: { tags: ["AI Assistant"], summary: "Re-chunk and re-embed a document", responses: { "200": { description: "Reprocessed" } } },
      },
      "/ai/documents/{id}": {
        delete: { tags: ["AI Assistant"], summary: "Delete a document and its vector chunks", responses: { "200": { description: "Deleted" } } },
      },
    },
  },
  apis: ["./src/modules/**/*.routes.ts"],
};

export const swaggerSpec = swaggerJsdoc(options);
