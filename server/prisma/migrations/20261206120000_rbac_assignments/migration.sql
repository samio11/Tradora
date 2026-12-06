CREATE TYPE "TaskStatus" AS ENUM ('OPEN', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');

ALTER TABLE "warehouses" ADD COLUMN "assignedToId" TEXT;
ALTER TABLE "purchase_orders" ADD COLUMN "assignedToId" TEXT;
ALTER TABLE "sales_orders" ADD COLUMN "assignedToId" TEXT;
ALTER TABLE "shipments" ADD COLUMN "assignedToId" TEXT;

ALTER TABLE "warehouses"
  ADD CONSTRAINT "warehouses_assignedToId_fkey"
  FOREIGN KEY ("assignedToId") REFERENCES "user"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "purchase_orders"
  ADD CONSTRAINT "purchase_orders_assignedToId_fkey"
  FOREIGN KEY ("assignedToId") REFERENCES "user"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "sales_orders"
  ADD CONSTRAINT "sales_orders_assignedToId_fkey"
  FOREIGN KEY ("assignedToId") REFERENCES "user"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "shipments"
  ADD CONSTRAINT "shipments_assignedToId_fkey"
  FOREIGN KEY ("assignedToId") REFERENCES "user"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "tasks" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT,
  "status" "TaskStatus" NOT NULL DEFAULT 'OPEN',
  "dueDate" TIMESTAMP(3),
  "assignedToId" TEXT NOT NULL,
  "createdById" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "tasks_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "tasks"
  ADD CONSTRAINT "tasks_organizationId_fkey"
  FOREIGN KEY ("organizationId") REFERENCES "organizations"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "tasks"
  ADD CONSTRAINT "tasks_assignedToId_fkey"
  FOREIGN KEY ("assignedToId") REFERENCES "user"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "tasks"
  ADD CONSTRAINT "tasks_createdById_fkey"
  FOREIGN KEY ("createdById") REFERENCES "user"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX "warehouses_assignedToId_idx" ON "warehouses"("assignedToId");
CREATE INDEX "purchase_orders_organizationId_assignedToId_idx"
  ON "purchase_orders"("organizationId", "assignedToId");
CREATE INDEX "sales_orders_organizationId_assignedToId_idx"
  ON "sales_orders"("organizationId", "assignedToId");
CREATE INDEX "shipments_organizationId_assignedToId_idx"
  ON "shipments"("organizationId", "assignedToId");
CREATE INDEX "tasks_organizationId_assignedToId_status_idx"
  ON "tasks"("organizationId", "assignedToId", "status");
CREATE INDEX "tasks_organizationId_dueDate_idx"
  ON "tasks"("organizationId", "dueDate");
