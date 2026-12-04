import type { ActivityEvent, PrismaClient, Resource, User } from "@prisma/client";
import DataLoader from "dataloader";

export type PublicUser = Omit<User, "passwordHash">;

export interface GraphQLLoaders {
  resourceById: DataLoader<string, Resource | null>;
  activitiesByResourceId: DataLoader<string, ActivityEvent[]>;
  userById: DataLoader<string, PublicUser | null>;
}

export function createGraphQLLoaders(prisma: PrismaClient): GraphQLLoaders {
  const resourceById = new DataLoader<string, Resource | null>(async (ids) => {
    const uniqueIds = Array.from(new Set(ids));
    const resources = await prisma.resource.findMany({
      where: { id: { in: uniqueIds } },
    });
    const byId = new Map(resources.map((r) => [r.id, r]));
    return ids.map((id) => byId.get(id) ?? null);
  });

  const userById = new DataLoader<string, PublicUser | null>(async (ids) => {
    const uniqueIds = Array.from(new Set(ids));
    const users = await prisma.user.findMany({
      where: { id: { in: uniqueIds } },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    const byId = new Map(users.map((u) => [u.id, u]));
    return ids.map((id) => byId.get(id) ?? null);
  });

  const activitiesByResourceId = new DataLoader<string, ActivityEvent[]>(
    async (resourceIds) => {
      const uniqueIds = Array.from(new Set(resourceIds));
      const events = await prisma.activityEvent.findMany({
        where: { resourceId: { in: uniqueIds } },
        orderBy: { createdAt: "desc" },
      });

      const grouped = new Map<string, ActivityEvent[]>();
      for (const event of events) {
        const list = grouped.get(event.resourceId);
        if (list) {
          list.push(event);
        } else {
          grouped.set(event.resourceId, [event]);
        }
      }

      return resourceIds.map((id) => grouped.get(id) ?? []);
    }
  );

  return {
    resourceById,
    activitiesByResourceId,
    userById,
  };
}

