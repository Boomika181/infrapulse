-- CreateEnum
CREATE TYPE "ResourceStatus" AS ENUM ('HEALTHY', 'WARNING', 'CRITICAL');

-- CreateEnum
CREATE TYPE "ResourceType" AS ENUM ('COMPUTE', 'DATABASE', 'STORAGE', 'NETWORK', 'KUBERNETES');

-- CreateEnum
CREATE TYPE "Environment" AS ENUM ('PRODUCTION', 'STAGING', 'DEVELOPMENT');

-- CreateEnum
CREATE TYPE "ActivityAction" AS ENUM ('CREATED', 'STATUS_CHANGED', 'HEALTH_CHECK', 'CONFIG_UPDATED');

-- CreateTable
CREATE TABLE "Resource" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" "ResourceType" NOT NULL,
    "status" "ResourceStatus" NOT NULL DEFAULT 'HEALTHY',
    "environment" "Environment" NOT NULL,
    "region" TEXT NOT NULL,
    "provider" TEXT NOT NULL DEFAULT 'AWS',
    "ipAddress" TEXT,
    "cpuUsage" DOUBLE PRECISION,
    "memoryUsage" DOUBLE PRECISION,
    "uptimePercent" DOUBLE PRECISION NOT NULL DEFAULT 99.95,
    "description" TEXT,
    "lastCheckedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Resource_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ActivityEvent" (
    "id" TEXT NOT NULL,
    "resourceId" TEXT NOT NULL,
    "action" "ActivityAction" NOT NULL,
    "previousStatus" "ResourceStatus",
    "newStatus" "ResourceStatus" NOT NULL,
    "message" TEXT NOT NULL,
    "actor" TEXT NOT NULL DEFAULT 'system',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ActivityEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Resource_name_key" ON "Resource"("name");

-- CreateIndex
CREATE INDEX "Resource_status_idx" ON "Resource"("status");

-- CreateIndex
CREATE INDEX "Resource_type_idx" ON "Resource"("type");

-- CreateIndex
CREATE INDEX "Resource_environment_idx" ON "Resource"("environment");

-- CreateIndex
CREATE INDEX "Resource_region_idx" ON "Resource"("region");

-- CreateIndex
CREATE INDEX "Resource_status_type_idx" ON "Resource"("status", "type");

-- CreateIndex
CREATE INDEX "Resource_createdAt_idx" ON "Resource"("createdAt" DESC);

-- CreateIndex
CREATE INDEX "ActivityEvent_resourceId_createdAt_idx" ON "ActivityEvent"("resourceId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "ActivityEvent_createdAt_idx" ON "ActivityEvent"("createdAt" DESC);

-- AddForeignKey
ALTER TABLE "ActivityEvent" ADD CONSTRAINT "ActivityEvent_resourceId_fkey" FOREIGN KEY ("resourceId") REFERENCES "Resource"("id") ON DELETE CASCADE ON UPDATE CASCADE;
