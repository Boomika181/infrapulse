import { Environment, ResourceStatus, ResourceType } from "@prisma/client";
import { requireAuth } from "../../auth/authorization.js";
import type { GraphQLContext } from "../../context.js";
import { handleResolverError } from "../errors.js";

const ALL_STATUSES: ResourceStatus[] = [
  ResourceStatus.HEALTHY,
  ResourceStatus.WARNING,
  ResourceStatus.CRITICAL,
];

const ALL_TYPES: ResourceType[] = [
  ResourceType.COMPUTE,
  ResourceType.DATABASE,
  ResourceType.STORAGE,
  ResourceType.NETWORK,
  ResourceType.KUBERNETES,
];

const ALL_ENVIRONMENTS: Environment[] = [
  Environment.PRODUCTION,
  Environment.STAGING,
  Environment.DEVELOPMENT,
];

export const dashboardResolvers = {
  Query: {
    dashboardStats: async (_parent: unknown, _args: unknown, ctx: GraphQLContext) => {
      try {
        requireAuth(ctx);
        const [
          statusGroups,
          typeGroups,
          environmentGroups,
          latestReading,
          telemetryReadingsCount,
        ] = await Promise.all([
          ctx.prisma.resource.groupBy({
            by: ["status"],
            _count: { _all: true },
          }),
          ctx.prisma.resource.groupBy({
            by: ["type"],
            _count: { _all: true },
          }),
          ctx.prisma.resource.groupBy({
            by: ["environment"],
            _count: { _all: true },
          }),
          ctx.prisma.telemetryReading.findFirst({
            orderBy: { recordedAt: "desc" },
            select: { recordedAt: true },
          }),
          ctx.prisma.telemetryReading.count(),
        ]);

        const statusMap = new Map<ResourceStatus, number>(
          statusGroups.map((row) => [row.status, row._count._all])
        );
        const typeMap = new Map<ResourceType, number>(
          typeGroups.map((row) => [row.type, row._count._all])
        );
        const environmentMap = new Map<Environment, number>(
          environmentGroups.map((row) => [row.environment, row._count._all])
        );

        const healthyResources = statusMap.get(ResourceStatus.HEALTHY) ?? 0;
        const warningResources = statusMap.get(ResourceStatus.WARNING) ?? 0;
        const criticalResources = statusMap.get(ResourceStatus.CRITICAL) ?? 0;
        const totalResources =
          healthyResources + warningResources + criticalResources;

        return {
          totalResources,
          healthyResources,
          warningResources,
          criticalResources,
          byStatus: ALL_STATUSES.map((status) => ({
            status,
            count: statusMap.get(status) ?? 0,
          })),
          byType: ALL_TYPES.map((type) => ({
            type,
            count: typeMap.get(type) ?? 0,
          })),
          byEnvironment: ALL_ENVIRONMENTS.map((environment) => ({
            environment,
            count: environmentMap.get(environment) ?? 0,
          })),
          lastMonitoringCheckAt: latestReading
            ? latestReading.recordedAt.toISOString()
            : null,
          telemetryReadingsCount,
        };
      } catch (error) {
        handleResolverError(error, "Failed to compute dashboard statistics.");
      }
    },
  },
};

