ALTER TABLE "ai_conversations"
  ADD COLUMN "createdByRole" "Role" NOT NULL DEFAULT 'OWNER';

CREATE INDEX "ai_conversations_organizationId_userId_createdByRole_idx"
  ON "ai_conversations"("organizationId", "userId", "createdByRole");
