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

Deploy the client and API as **two separate Vercel projects** from this GitHub repository:

1. Create a PostgreSQL database that supports `pgvector`. The initial Prisma migration enables the `vector` extension. Use the database provider's direct connection URL when applying migrations.
2. In Vercel, import this repository as an API project and set **Root Directory** to `server`. Keep the included `vercel.json`; it exposes the Express app as a Vercel Function. Assign the project a stable domain, such as `tradora-api.vercel.app`.
3. Add these environment variables to the API project (at least for **Production**):

   | Variable | Value |
   | --- | --- |
   | `DATABASE_URL` | Production PostgreSQL connection URL with `pgvector` available |
   | `BETTER_AUTH_SECRET` | Unique random secret (at least 32 characters); never reuse the development default |
   | `FRONTEND_URL` | Exact public client origin, e.g. `https://tradora.vercel.app` |
   | `BACKEND_URL` | Exact API origin, e.g. `https://tradora-api.vercel.app` |

   Configure optional services only if you use them: `REDIS_URL`, Google OAuth credentials, SMTP settings, Cloudinary credentials, and the API key for the selected AI provider. Set Google OAuth's authorized redirect URI to `https://<api-domain>/api/v1/auth/callback/google` if Google sign-in is enabled. Vercel provides `NODE_ENV=production` for production deployments.
4. Apply the production database migrations once, before using the app. From PowerShell in the repository:

   ```powershell
   cd server
   $env:DATABASE_URL = "<production direct PostgreSQL URL>"
   npm ci
   npm run prisma:deploy
   Remove-Item Env:DATABASE_URL
   ```

   Do not run `prisma:seed` against production; the seed script creates development data and credentials.
5. Deploy the API project and verify `https://<api-domain>/health` returns a healthy database status.
6. Import the same repository again as the client project and set **Root Directory** to `client`. Add `NEXT_PUBLIC_API_URL` with the API base URL, e.g. `https://tradora-api.vercel.app/api/v1`, for each Vercel environment you will use, then deploy.
7. Verify sign-up/login and the client/API connection on the deployed frontend. Keep `FRONTEND_URL` in the API project equal to the frontend's exact origin; CORS and Better Auth use this value. Vercel preview URLs have different origins and are not automatically trusted.

Set secrets in Vercel's project environment-variable settings, not in source files or committed `.env` files. Redeploy after changing environment variables. The API's Vercel configuration is in [server/vercel.json](./server/vercel.json).
