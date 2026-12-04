import type { TelemetryReading } from "@prisma/client";
import { requireAuth } from "../../auth/authorization.js";
import type { GraphQLContext } from "../../context.js";
import { handleResolverError } from "../errors.js";
import {
  resourceIdSchema,
  telemetryLimitSchema,
  validateInput,
} from "../validation/resource.validation.js";

export const telemetryResolvers = {
  Query: {
    telemetryHistory: async (
      _parent: unknown,
      args: { resourceId: unknown; limit?: number | null },
      ctx: GraphQLContext
    ) => {
      try {
        requireAuth(ctx);
        const resourceId = validateInput(resourceIdSchema, args.resourceId);
        const limit = validateInput(
          telemetryLimitSchema,
          args.limit === null ? undefined : args.limit
        );

        const newestFirst = await ctx.prisma.telemetryReading.findMany({
          where: { resourceId },
          orderBy: { recordedAt: "desc" },
          take: limit,
        });

        // Return chronologically ascending for time-series charts
        return newestFirst.reverse();
      } catch (error) {
        handleResolverError(error, "Failed to fetch telemetry history.");
      }
    },

    latestTelemetry: async (
      _parent: unknown,
      args: { resourceId: unknown },
      ctx: GraphQLContext
    ) => {
      try {
        requireAuth(ctx);
        const resourceId = validateInput(resourceIdSchema, args.resourceId);
        return await ctx.prisma.telemetryReading.findFirst({
          where: { resourceId },
          orderBy: { recordedAt: "desc" },
        });
      } catch (error) {
        handleResolverError(error, "Failed to fetch latest telemetry reading.");
      }
    },
  },

  TelemetryReading: {
    recordedAt: (parent: TelemetryReading) => parent.recordedAt.toISOString(),
  },
};

