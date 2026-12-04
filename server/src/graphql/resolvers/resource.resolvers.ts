import {
  ActivityAction,
  Prisma,
  type ActivityEvent,
  type Resource,
} from "@prisma/client";
import { requireAdmin, requireAuth } from "../../auth/authorization.js";
import type { GraphQLContext } from "../../context.js";
import { handleResolverError, notFoundError } from "../errors.js";
import {
  DEFAULT_PAGE_SIZE,
  activityLimitSchema,
  createResourceSchema,
  paginationSchema,
  resourceFilterSchema,
  resourceIdSchema,
  resourceSortSchema,
  updateResourceStatusSchema,
  validateInput,
} from "../validation/resource.validation.js";

const SORT_FIELD_MAP = {
  NAME: "name",
  STATUS: "status",
  TYPE: "type",
  ENVIRONMENT: "environment",
  CREATED_AT: "createdAt",
} as const;

type ResourceWithOptionalActivities = Resource & {
  activities?: ActivityEvent[];
};

export const resourceResolvers = {
  Query: {
    resources: async (
      _parent: unknown,
      args: { filter?: unknown; pagination?: unknown; sort?: unknown },
      ctx: GraphQLContext
    ) => {
      try {
        requireAuth(ctx);
        const filter = validateInput(resourceFilterSchema, args.filter);
        const pagination = validateInput(paginationSchema, args.pagination);
        const sort = validateInput(resourceSortSchema, args.sort);

        const limit = pagination?.limit ?? DEFAULT_PAGE_SIZE;
        const offset = pagination?.offset ?? 0;

        const sortFieldKey = sort?.field ?? "CREATED_AT";
        const sortField = SORT_FIELD_MAP[sortFieldKey];
        const sortOrder = (sort?.order ?? "DESC").toLowerCase() as "asc" | "desc";

        const where: Prisma.ResourceWhereInput = {};

        if (filter?.status) {
          where.status = filter.status;
        }
        if (filter?.type) {
          where.type = filter.type;
        }
        if (filter?.environment) {
          where.environment = filter.environment;
        }
        if (filter?.search && filter.search.length > 0) {
          where.OR = [
            { name: { contains: filter.search, mode: "insensitive" } },
            { region: { contains: filter.search, mode: "insensitive" } },
            { provider: { contains: filter.search, mode: "insensitive" } },
            { description: { contains: filter.search, mode: "insensitive" } },
          ];
        }

        const [items, totalCount] = await Promise.all([
          ctx.prisma.resource.findMany({
            where,
            orderBy: [{ [sortField]: sortOrder }, { id: "asc" }],
            skip: offset,
            take: limit,
          }),
          ctx.prisma.resource.count({ where }),
        ]);

        const totalPages = totalCount === 0 ? 0 : Math.ceil(totalCount / limit);
        const page = Math.floor(offset / limit) + 1;

        return {
          items,
          totalCount,
          limit,
          offset,
          page,
          pageSize: limit,
          totalPages,
          hasNextPage: offset + items.length < totalCount,
          hasPreviousPage: offset > 0,
        };
      } catch (error) {
        handleResolverError(error, "Failed to fetch infrastructure resources.");
      }
    },

    resource: async (
      _parent: unknown,
      args: { id: unknown },
      ctx: GraphQLContext
    ) => {
      try {
        requireAuth(ctx);
        const id = validateInput(resourceIdSchema, args.id);
        return await ctx.prisma.resource.findUnique({
          where: { id },
          include: {
            activities: {
              orderBy: { createdAt: "desc" },
              take: 50,
            },
          },
        });
      } catch (error) {
        handleResolverError(error, "Failed to fetch infrastructure resource.");
      }
    },
  },

  Mutation: {
    createResource: async (
      _parent: unknown,
      args: { input: unknown },
      ctx: GraphQLContext
    ) => {
      try {
        const actorUser = requireAdmin(ctx);
        const input = validateInput(createResourceSchema, args.input);

        return await ctx.prisma.$transaction(async (tx) => {
          const created = await tx.resource.create({
            data: {
              name: input.name,
              type: input.type,
              status: input.status,
              environment: input.environment,
              region: input.region,
              provider: input.provider,
              ipAddress: input.ipAddress ?? null,
              cpuUsage: input.cpuUsage ?? null,
              memoryUsage: input.memoryUsage ?? null,
              uptimePercent: input.uptimePercent,
              description: input.description ?? null,
              lastCheckedAt: new Date(),
            },
          });

          const activity = await tx.activityEvent.create({
            data: {
              resourceId: created.id,
              action: ActivityAction.CREATED,
              previousStatus: null,
              newStatus: created.status,
              message: `Registered ${created.type.toLowerCase()} resource "${created.name}" in ${created.environment.toLowerCase()} (${created.region}).`,
              actor: actorUser.email,
              actorUserId: actorUser.id,
            },
          });

          return {
            ...created,
            activities: [activity],
          };
        });
      } catch (error) {
        handleResolverError(error, "Failed to create infrastructure resource.");
      }
    },

    updateResourceStatus: async (
      _parent: unknown,
      args: { id: unknown; status: unknown; message?: unknown },
      ctx: GraphQLContext
    ) => {
      try {
        const actorUser = requireAdmin(ctx);
        const input = validateInput(updateResourceStatusSchema, args);

        return await ctx.prisma.$transaction(async (tx) => {
          const existing = await tx.resource.findUnique({
            where: { id: input.id },
          });

          if (!existing) {
            throw notFoundError(`Resource with ID "${input.id}" was not found.`);
          }

          const updated = await tx.resource.update({
            where: { id: input.id },
            data: {
              status: input.status,
              lastCheckedAt: new Date(),
            },
          });

          const defaultMessage =
            existing.status === input.status
              ? `Confirmed status as ${input.status} during manual verification.`
              : `Status transitioned from ${existing.status} to ${input.status}.`;

          await tx.activityEvent.create({
            data: {
              resourceId: updated.id,
              action: ActivityAction.STATUS_CHANGED,
              previousStatus: existing.status,
              newStatus: input.status,
              message: input.message ?? defaultMessage,
              actor: actorUser.email,
              actorUserId: actorUser.id,
            },
          });

          const activities = await tx.activityEvent.findMany({
            where: { resourceId: updated.id },
            orderBy: { createdAt: "desc" },
            take: 50,
          });

          return {
            ...updated,
            activities,
          };
        });
      } catch (error) {
        handleResolverError(error, "Failed to update resource status.");
      }
    },
  },

  Resource: {
    lastCheckedAt: (parent: Resource) => parent.lastCheckedAt.toISOString(),
    createdAt: (parent: Resource) => parent.createdAt.toISOString(),
    updatedAt: (parent: Resource) => parent.updatedAt.toISOString(),
    activities: async (
      parent: ResourceWithOptionalActivities,
      args: { limit?: number | null },
      ctx: GraphQLContext
    ) => {
      const limit = validateInput(
        activityLimitSchema,
        args.limit === null ? undefined : args.limit
      );

      if (parent.activities) {
        return parent.activities.slice(0, limit);
      }

      // Batched via per-request DataLoader to prevent N+1 queries on resource lists
      const batched = await ctx.loaders.activitiesByResourceId.load(parent.id);
      return batched.slice(0, limit);
    },
  },
};

