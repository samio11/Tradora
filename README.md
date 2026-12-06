# Tradora

**AI-powered, multi-tenant supply chain management for businesses in Bangladesh and the United States.**

Tradora provides organization workspaces for managing products, suppliers, customers, warehouses, inventory, purchasing, sales, shipments, financial transactions, analytics, and operational documents. It supports Bangladesh (`BDT`, `Asia/Dhaka`, `+880`) and United States (`USD`, US time zones, `+1`) market settings.

> **Project status:** The core client and server are implemented. Role-specific dashboards and API permissions are in place. Final end-to-end testing and deployment infrastructure beyond the server Dockerfile remain.

## Features

- **Multi-tenant workspaces:** Organization membership, invitations, organization switching, and organization-scoped business data.
- **Role-based access control:** `OWNER`, `ADMIN`, `MANAGER`, and `STAFF`, with permission checks in the frontend and server.
- **Authentication:** Better Auth with email/password, Google OAuth support, email verification, password recovery, and session cookies.
- **Supply chain operations:** Supplier/customer records, product catalog and categories, warehouses, inventory movements and valuation, purchase orders, sales orders, shipments, and transactions.
- **Inventory safeguards:** Atomic stock changes, movement history, low-stock alerts, warehouse transfers, and configurable negative-stock behavior.
- **Financial operations:** Payment tracking, transaction summaries, regional currency formatting, and decimal-safe calculations.
- **AI supply chain assistant:** Retrieval-augmented chat, source citations, document parsing, embeddings, and PostgreSQL `pgvector` search. AI chat is available only to `OWNER` and `MANAGER`.
- **Documents:** PDF, DOCX, TXT, and CSV parsing for the organization knowledge base. Document permissions are separate from AI chat access.
- **Localization and themes:** English and Bangla, plus light, dark, and system themes.
- **Operations and observability:** Redis organization-scoped caching, API rate limiting, Helmet, CORS, Pino logging, and Swagger documentation.

## Role Access

| Role | Dashboard focus | AI chat |
| --- | --- | --- |
| `OWNER` | Full organization, team, business, financial, and operational overview | Yes |
| `ADMIN` | Daily operations, authorized financial summaries, and team administration; no owner-only controls | No |
| `MANAGER` | Inventory, suppliers, orders, shipments, and operational reporting | Yes |
| `STAFF` | Assigned tasks, orders, shipments, and authorized warehouse inventory | No |

Each role has a distinct dashboard and sidebar. Direct dashboard routes are checked by the client, while protected API actions are checked by server middleware. STAFF records are scoped to assigned responsibilities. The seeded superadmin identity belongs to an organization as `OWNER`; there is no separate `SUPER_ADMIN` organization role.

## Technology

### Client

- Next.js 15 App Router, React 19, TypeScript
- Tailwind CSS 4, shadcn/ui and Radix UI
- Redux Toolkit and RTK Query
- TanStack Table, Recharts, Framer Motion
- `next-intl` (English/Bangla), `next-themes`
- Vitest and React Testing Library

### Server

- Node.js, Express 5, TypeScript
- PostgreSQL, Prisma ORM, `pgvector`
- Better Auth, Redis
- Provider-independent AI integrations for OpenRouter, Google Gemini, and Groq
- Multer, Cloudinary, Nodemailer
- Vitest, Supertest, Swagger/OpenAPI

## Repository Layout

```text
client/
  src/app/                    Next.js routes and dashboard pages
  src/components/dashboard/   Role dashboards, sidebar, and AI copilot
  src/lib/constants.ts        Client role permissions and route checks
  src/store/                  RTK Query API and Redux state
  messages/                   English and Bangla translations
server/
  prisma/                     Prisma schema, migrations, and seed script
  src/app/                    App configuration, middleware, and API routes
  src/modules/                Auth, organizations, supply chain, analytics, and AI
  src/shared/constants/rbac.ts Server role permissions
  tests/                      Unit and API integration tests
  Dockerfile                  Server container image
```

## Requirements

- Node.js 22 LTS recommended, with npm
- PostgreSQL with the `pgvector` extension
- Redis is optional for local development; caching is disabled gracefully when it is not configured
- An API key for the selected AI provider is required to use AI chat and embeddings

## Local Development

Clone the repository, then configure and start the server:

```bash
cd server
npm ci
cp .env.example .env
```

Edit `server/.env` before continuing:

- Set `DATABASE_URL` to a PostgreSQL database with `pgvector` available.
- Set a unique, secure `BETTER_AUTH_SECRET` and the desired `FRONTEND_URL`.
- Change `SUPER_ADMIN_EMAIL` and `SUPER_ADMIN_PASSWORD` before seeding.
- Configure the API key for the selected `AI_PROVIDER` to enable AI features.
- Configure Google OAuth, SMTP, Redis, and Cloudinary when those integrations are needed.

Apply migrations, seed development data, and start the API:

```bash
npx prisma generate
npx prisma migrate deploy
npm run prisma:seed
npm run dev
```

In a second terminal, configure and start the client:

```bash
cd client
npm ci
cp .env.example .env.local
npm run dev
```

Set `NEXT_PUBLIC_API_URL` in `client/.env.local` to the server API base URL if it differs from `http://localhost:5000/api/v1`.

### Local URLs

- Client: `http://localhost:3000`
- API: `http://localhost:5000/api/v1`
- Swagger UI: `http://localhost:5000/api/docs`
- Health check: `http://localhost:5000/health`

## Scripts

Run commands from either `client/` or `server/`, as appropriate:

```bash
npm run dev
npm run typecheck
npm test
npm run build
```

The server also provides:

```bash
npm run prisma:generate
npm run prisma:migrate
npm run prisma:deploy
npm run prisma:seed
```

## Seed Data

`server/prisma/seed.ts` creates development organizations and sample supply chain data, including an OWNER, MANAGER, ADMIN, and STAFF members. The OWNER email and password are configured using `SUPER_ADMIN_EMAIL` and `SUPER_ADMIN_PASSWORD`. Seed credentials are for local development only; replace them before use and never deploy them.

## Deployment

The repository includes `server/Dockerfile`. A root Docker Compose setup, Nginx configuration, Kubernetes manifests, and full end-to-end deployment verification have not yet been completed. Review environment values, rotate all development credentials, configure production database/auth/provider settings, and follow the deployment platform's security guidance before exposing a deployment.
