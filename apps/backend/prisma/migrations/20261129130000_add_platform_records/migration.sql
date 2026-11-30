-- CreateTable
CREATE TABLE "PlatformRecord" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "key" TEXT,
    "ownerId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "data" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlatformRecord_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PlatformRecord_kind_key_key" ON "PlatformRecord"("kind", "key");

-- CreateIndex
CREATE INDEX "PlatformRecord_kind_ownerId_idx" ON "PlatformRecord"("kind", "ownerId");

-- CreateIndex
CREATE INDEX "PlatformRecord_kind_status_idx" ON "PlatformRecord"("kind", "status");
