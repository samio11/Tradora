# Tradora — AI-Powered Multi-Tenant Supply Chain Management SaaS

Tradora is a production-ready, multi-tenant Supply Chain Management SaaS built for small and medium-sized businesses operating in **Bangladesh (BDT ৳)** and the **United States (USD \$)**.

> **Current Stage:** Backend Server (`server/`) implemented & verified. Frontend (`client/`) and DevOps (Docker Compose / Nginx / Kubernetes / Minikube) follow next.

---

## Core Capabilities

- **Multi-Tenant Organizations & RBAC**: Isolated tenant workspaces with `OWNER`, `ADMIN`, `MANAGER`, and `STAFF` roles, member invitations, and organization switching.
- **Authentication**: Better Auth with Email/Password, Google OAuth, email verification, forgot/reset password, and secure HTTP-only session cookies.
- **Bangladesh & USA Market Support**: Region-aware currency (`BDT` / `USD`), timezones (`Asia/Dhaka` / US zones), configurable tax rates, and payment methods (`bKash`, `Nagad`, `Stripe`, `Bank Transfer`, `Card`, `Cash`).
- **Supply Chain Operations**:
  - Suppliers & Customers CRUD with order/purchase history
  - Product Catalog & Categories with Cloudinary image uploads
  - Multi-Warehouse Management & Atomic Inventory Control (stock in/out, adjustments, warehouse transfers, valuation, low-stock alerts, negative-stock guard)
  - Procurement Reorder Recommendations & Supplier Performance
  - Purchase Orders with partial/full receiving into inventory
  - Sales Orders with duplicate-deduction guard, payment tracking & invoice data
  - Shipments with multi-step delivery tracking timeline
  - Financial Transactions & Monthly Cash Flow Summaries (`Decimal` precision via `decimal.js` + Prisma `Decimal`)
- **AI RAG Supply Chain Assistant**:
  - Document Knowledge Base (`PDF`, `DOCX`, `TXT`, `CSV`) with text extraction, chunking, vector embeddings, and PostgreSQL `pgvector` similarity search
  - Controlled, parameterized, org-isolated Prisma read tools (no arbitrary LLM SQL)
  - Prompt-injection sanitization and source citations
- **Performance & Observability**: Redis org-scoped caching & invalidation, Helmet, CORS, rate limiting, Pino structured logging, and OpenAPI/Swagger docs at `/api/docs`.

---

## Technology Stack

### Backend (`server/`)
- **Runtime & Framework:** Node.js, Express 5, TypeScript
- **Database & Vector Store:** PostgreSQL + `pgvector` + Prisma ORM
- **Authentication:** Better Auth + Google OAuth
- **Cache & Rate Limiting:** Redis (`redis`, `rate-limit-redis`)
- **AI & Document Parsing:** Provider-independent AI layer (OpenRouter / Google Gemini / Groq), `pdf-parse`, `mammoth`, `csv-parse`
- **Uploads & Email:** Multer + Cloudinary, Nodemailer
- **Financial Math:** `decimal.js` + Prisma `Decimal`
- **Testing & Docs:** Vitest, Supertest, Swagger (`swagger-jsdoc` + `swagger-ui-express`)

### Frontend (`client/`) — *Upcoming*
- Next.js (App Router), TypeScript, Tailwind CSS, shadcn/ui, Redux Toolkit, TanStack Table, Recharts, `next-intl` (English & Bangla), `next-themes` (Light/Dark/System).

---

## Server Folder Structure

```text
server/
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   └── seed.ts
├── src/
│   ├── app/
│   │   ├── config/          # Env validation, Prisma, Better Auth, Pino logger, Swagger
│   │   ├── errors/          # AppError, Prisma error & Zod error handlers
│   │   ├── middlewares/     # authenticate, requireOrg, requirePermission, upload, rateLimiter
│   │   ├── routes/          # /api/v1 router registry
│   │   └── utils/           # catchAsync, sendResponse, pagination
│   ├── integrations/
│   │   ├── ai/              # Provider-independent LLM/Embeddings + PDF/DOCX/TXT/CSV parser
│   │   ├── cloudinary/      # Buffer image uploads & cleanup
│   │   ├── email/           # Nodemailer verification, reset & invitation emails
│   │   └── redis/           # Org-scoped caching & invalidation
│   ├── modules/             # auth, organizations, users, suppliers, customers, categories,
│   │                        # products, warehouses, inventory, procurement, purchase-orders,
│   │                        # sales-orders, shipments, transactions, analytics, ai-assistant
│   ├── shared/              # RBAC constants, Decimal helpers, activity/notification helpers
│   ├── app.ts
│   └── server.ts
├── tests/                   # Vitest unit & Supertest integration suites
├── Dockerfile
└── package.json
```

---

## Server Setup & Commands

1. **Configure Environment:**
   ```bash
   cd server
   cp .env.example .env
   ```
   Fill in `DATABASE_URL` (PostgreSQL with `pgvector`), `BETTER_AUTH_SECRET`, and optional Redis, Cloudinary, SMTP, Google OAuth, and AI keys.

2. **Install & Migrate Database:**
   ```bash
   npm install
   npx prisma generate
   npx prisma migrate deploy
   npm run prisma:seed
   ```

3. **Run Development Server:**
   ```bash
   npm run dev
   ```
   - API Base: `http://localhost:5000/api/v1`
   - Swagger Docs: `http://localhost:5000/api/docs`
   - Health Check: `http://localhost:5000/health`

4. **Run Tests & Build:**
   ```bash
   npm run typecheck
   npm run build
   npm test
   ```

---

## Demo Seed Accounts (Development Only)

- **Owner:** Configured via `SUPER_ADMIN_EMAIL` / `SUPER_ADMIN_PASSWORD` in `.env`
- **Manager:** `manager@tradora.app` / `Manager@123`

> **Note:** Never deploy demo credentials to production without changing passwords.
