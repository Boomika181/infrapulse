import type { ActivityEvent, Resource } from "@prisma/client";
import { requireAuth } from "../../auth/authorization.js";
import type { GraphQLContext } from "../../context.js";
import { handleResolverError } from "../errors.js";
import {
  activityLimitSchema,
  validateInput,
} from "../validation/resource.validation.js";

type ActivityEventWithOptionalResource = ActivityEvent & {
  resource?: Resource;
};

export const activityResolvers = {
  Query: {
    recentActivity: async (
      _parent: unknown,
      args: { limit?: number | null },
      ctx: GraphQLContext
    ) => {
      try {
        requireAuth(ctx);
        const limit = validateInput(
          activityLimitSchema,
          args.limit === null ? undefined : args.limit
        );

        return await ctx.prisma.activityEvent.findMany({
          take: limit,
          orderBy: { createdAt: "desc" },
          include: { resource: true },
        });
      } catch (error) {
        handleResolverError(error, "Failed to fetch recent infrastructure activity.");
      }
    },
  },

  ActivityEvent: {
    createdAt: (parent: ActivityEvent) => parent.createdAt.toISOString(),
    resource: async (
      parent: ActivityEventWithOptionalResource,
      _args: unknown,
      ctx: GraphQLContext
    ) => {
      if (parent.resource) {
        return parent.resource;
      }
      const loaded = await ctx.loaders.resourceById.load(parent.resourceId);
      if (loaded) {
        return loaded;
      }
      return ctx.prisma.resource.findUniqueOrThrow({
        where: { id: parent.resourceId },
      });
    },
    actorUser: async (
      parent: ActivityEvent,
      _args: unknown,
      ctx: GraphQLContext
    ) => {
      if (!parent.actorUserId) {
        return null;
      }
      return ctx.loaders.userById.load(parent.actorUserId);
    },
  },
};

