import type { ApolloServer } from "@apollo/server";
import { Role, type PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { signAccessToken } from "../auth/jwt.js";
import { hashPassword } from "../auth/password.js";
import { createGraphQLContext, type GraphQLContext } from "../context.js";
import { createApolloServer } from "../server.js";
import {
  createTestPrismaClient,
  getIsolatedTestDatabaseUrl,
  resetAndSeedTestDb,
  syncTestSchema,
} from "./testDb.js";

const GET_RESOURCES = `#graphql
  query GetResources(
    $filter: ResourceFilterInput
    $pagination: PaginationInput
    $sort: ResourceSortInput
  ) {
    resources(filter: $filter, pagination: $pagination, sort: $sort) {
      items {
        id
        name
        type
        status
        environment
        region
        provider
      }
      totalCount
      limit
      offset
      page
      pageSize
      totalPages
      hasNextPage
      hasPreviousPage
    }
  }
`;

const GET_RESOURCES_WITH_ACTIVITIES = `#graphql
  query GetResourcesWithActivities {
    resources(pagination: { limit: 10, offset: 0 }) {
      items {
        id
        name
        activities(limit: 2) {
          id
          action
        }
      }
      totalCount
    }
  }
`;

const GET_RESOURCE = `#graphql
  query GetResource($id: ID!) {
    resource(id: $id) {
      id
      name
      status
      type
      environment
      region
      activities {
        id
        action
        previousStatus
        newStatus
        message
      }
    }
  }
`;

const GET_DASHBOARD_STATS = `#graphql
  query GetDashboardStats {
    dashboardStats {
      totalResources
      healthyResources
      warningResources
      criticalResources
      byStatus {
        status
        count
      }
      byType {
        type
        count
      }
      byEnvironment {
        environment
        count
      }
    }
  }
`;

const GET_RECENT_ACTIVITY = `#graphql
  query GetRecentActivity($limit: Int) {
    recentActivity(limit: $limit) {
      id
      action
      previousStatus
      newStatus
      message
      actor
      createdAt
      resource {
        id
        name
        status
      }
    }
  }
`;

const CREATE_RESOURCE = `#graphql
  mutation CreateResource($input: CreateResourceInput!) {
    createResource(input: $input) {
      id
      name
      type
      status
      environment
      region
      provider
      ipAddress
      cpuUsage
      memoryUsage
      uptimePercent
      activities {
        action
        newStatus
        message
      }
    }
  }
`;

const UPDATE_RESOURCE_STATUS = `#graphql
  mutation UpdateResourceStatus($id: ID!, $status: ResourceStatus!, $message: String) {
    updateResourceStatus(id: $id, status: $status, message: $message) {
      id
      name
      status
      activities(limit: 5) {
        action
        previousStatus
        newStatus
        message
        actor
      }
    }
  }
`;

describe("InfraPulse GraphQL API Integration Tests", () => {
  let server: ApolloServer<GraphQLContext>;
  let prisma: PrismaClient;
  let adminAuthHeader: string;

  beforeAll(async () => {
    const testDatabaseUrl = getIsolatedTestDatabaseUrl();
    syncTestSchema(testDatabaseUrl);
    prisma = createTestPrismaClient(testDatabaseUrl);
    server = createApolloServer();
    await server.start();
  });

  beforeEach(async () => {
    await resetAndSeedTestDb(prisma);
    const admin = await prisma.user.create({
      data: {
        id: "test-admin-1",
        name: "Test Admin",
        email: "admin@test.local",
        passwordHash: await hashPassword("AdminPass123!"),
        role: Role.ADMIN,
        isActive: true,
      },
    });
    adminAuthHeader = `Bearer ${signAccessToken(admin.id)}`;
  });

  afterAll(async () => {
    await server.stop();
    await prisma.$disconnect();
  });

  async function execute<TData = Record<string, unknown>>(
    query: string,
    variables?: Record<string, unknown>
  ) {
    const response = await server.executeOperation<TData>(
      { query, variables },
      { contextValue: await createGraphQLContext(prisma, adminAuthHeader) }
    );
    expect(response.body.kind).toBe("single");
    if (response.body.kind !== "single") {
      throw new Error("Expected single GraphQL response");
    }
    return response.body.singleResult;
  }

  describe("Resource queries, pagination, sorting & filtering", () => {
    it("returns paginated resources ordered newest first by default", async () => {
      const result = await execute<{
        resources: {
          items: Array<{ id: string; name: string }>;
          totalCount: number;
          page: number;
          pageSize: number;
          totalPages: number;
          hasNextPage: boolean;
          hasPreviousPage: boolean;
        };
      }>(GET_RESOURCES);

      expect(result.errors).toBeUndefined();
      expect(result.data?.resources.items).toHaveLength(4);
      expect(result.data?.resources.totalCount).toBe(4);
      expect(result.data?.resources.page).toBe(1);
      expect(result.data?.resources.pageSize).toBe(10);
      expect(result.data?.resources.totalPages).toBe(1);
      expect(result.data?.resources.hasNextPage).toBe(false);
      expect(result.data?.resources.hasPreviousPage).toBe(false);
      expect(result.data?.resources.items.map((r) => r.id)).toEqual([
        "test-res-4",
        "test-res-3",
        "test-res-2",
        "test-res-1",
      ]);
    });

    it("supports database-level pagination with limit and offset", async () => {
      const page1 = await execute<{
        resources: {
          items: Array<{ id: string }>;
          totalCount: number;
          page: number;
          totalPages: number;
          hasNextPage: boolean;
          hasPreviousPage: boolean;
        };
      }>(GET_RESOURCES, { pagination: { limit: 2, offset: 0 } });

      expect(page1.errors).toBeUndefined();
      expect(page1.data?.resources.items.map((r) => r.id)).toEqual([
        "test-res-4",
        "test-res-3",
      ]);
      expect(page1.data?.resources).toMatchObject({
        totalCount: 4,
        page: 1,
        totalPages: 2,
        hasNextPage: true,
        hasPreviousPage: false,
      });

      const page2 = await execute<{
        resources: {
          items: Array<{ id: string }>;
          page: number;
          hasNextPage: boolean;
          hasPreviousPage: boolean;
        };
      }>(GET_RESOURCES, { pagination: { limit: 2, offset: 2 } });

      expect(page2.errors).toBeUndefined();
      expect(page2.data?.resources.items.map((r) => r.id)).toEqual([
        "test-res-2",
        "test-res-1",
      ]);
      expect(page2.data?.resources).toMatchObject({
        page: 2,
        hasNextPage: false,
        hasPreviousPage: true,
      });
    });

    it("supports sorting by name and status in ascending and descending order", async () => {
      const ascByName = await execute<{
        resources: { items: Array<{ name: string }> };
      }>(GET_RESOURCES, { sort: { field: "NAME", order: "ASC" } });

      expect(ascByName.errors).toBeUndefined();
      expect(ascByName.data?.resources.items.map((r) => r.name)).toEqual([
        "dev-object-vault",
        "prod-api-cluster-01",
        "prod-pg-primary",
        "stg-ingest-worker",
      ]);

      const descByName = await execute<{
        resources: { items: Array<{ name: string }> };
      }>(GET_RESOURCES, { sort: { field: "NAME", order: "DESC" } });

      expect(descByName.errors).toBeUndefined();
      expect(descByName.data?.resources.items.map((r) => r.name)).toEqual([
        "stg-ingest-worker",
        "prod-pg-primary",
        "prod-api-cluster-01",
        "dev-object-vault",
      ]);
    });

    it("combines filtering, sorting, and pagination accurately", async () => {
      const res = await execute<{
        resources: {
          items: Array<{ id: string; name: string }>;
          totalCount: number;
          hasNextPage: boolean;
        };
      }>(GET_RESOURCES, {
        filter: { environment: "PRODUCTION" },
        sort: { field: "NAME", order: "ASC" },
        pagination: { limit: 1, offset: 0 },
      });

      expect(res.errors).toBeUndefined();
      expect(res.data?.resources.totalCount).toBe(2);
      expect(res.data?.resources.hasNextPage).toBe(true);
      expect(res.data?.resources.items.map((r) => r.name)).toEqual([
        "prod-api-cluster-01",
      ]);
    });

    it("rejects invalid pagination inputs with BAD_USER_INPUT", async () => {
      const overLimit = await execute(GET_RESOURCES, {
        pagination: { limit: 250, offset: 0 },
      });
      expect(overLimit.errors?.[0].extensions?.code).toBe("BAD_USER_INPUT");

      const negativeOffset = await execute(GET_RESOURCES, {
        pagination: { limit: 10, offset: -5 },
      });
      expect(negativeOffset.errors?.[0].extensions?.code).toBe("BAD_USER_INPUT");
    });

    it("batches nested Resource.activities via DataLoader across resource lists", async () => {
      const result = await execute<{
        resources: {
          items: Array<{ id: string; activities: Array<{ id: string }> }>;
        };
      }>(GET_RESOURCES_WITH_ACTIVITIES);

      expect(result.errors).toBeUndefined();
      const res1 = result.data?.resources.items.find((r) => r.id === "test-res-1");
      const res3 = result.data?.resources.items.find((r) => r.id === "test-res-3");
      expect(res1?.activities).toHaveLength(1);
      expect(res3?.activities).toHaveLength(1);
    });

    it("filters resources by status, type, environment, and case-insensitive search", async () => {
      const byStatus = await execute<{
        resources: { items: Array<{ id: string }> };
      }>(GET_RESOURCES, { filter: { status: "CRITICAL" } });
      expect(byStatus.errors).toBeUndefined();
      expect(byStatus.data?.resources.items.map((r) => r.id)).toEqual([
        "test-res-3",
      ]);

      const byTypeAndEnv = await execute<{
        resources: { items: Array<{ id: string }> };
      }>(GET_RESOURCES, {
        filter: { type: "DATABASE", environment: "PRODUCTION" },
      });
      expect(byTypeAndEnv.errors).toBeUndefined();
      expect(byTypeAndEnv.data?.resources.items.map((r) => r.id)).toEqual([
        "test-res-2",
      ]);

      const bySearch = await execute<{
        resources: { items: Array<{ id: string }> };
      }>(GET_RESOURCES, { filter: { search: "EU-WEST" } });
      expect(bySearch.errors).toBeUndefined();
      expect(bySearch.data?.resources.items.map((r) => r.id)).toEqual([
        "test-res-2",
      ]);
    });

    it("fetches a single resource with its activity history", async () => {
      const result = await execute<{
        resource: {
          id: string;
          name: string;
          activities: Array<{ action: string; newStatus: string }>;
        } | null;
      }>(GET_RESOURCE, { id: "test-res-3" });

      expect(result.errors).toBeUndefined();
      expect(result.data?.resource?.name).toBe("stg-ingest-worker");
      expect(result.data?.resource?.activities).toHaveLength(1);
      expect(result.data?.resource?.activities[0]).toMatchObject({
        action: "STATUS_CHANGED",
        newStatus: "CRITICAL",
      });
    });

    it("returns null when querying a nonexistent resource ID", async () => {
      const result = await execute<{ resource: unknown }>(GET_RESOURCE, {
        id: "does-not-exist",
      });

      expect(result.errors).toBeUndefined();
      expect(result.data?.resource).toBeNull();
    });
  });

  describe("Dashboard statistics & recent activity", () => {
    it("computes accurate dashboard statistics from PostgreSQL", async () => {
      const result = await execute<{
        dashboardStats: {
          totalResources: number;
          healthyResources: number;
          warningResources: number;
          criticalResources: number;
          byType: Array<{ type: string; count: number }>;
          byEnvironment: Array<{ environment: string; count: number }>;
        };
      }>(GET_DASHBOARD_STATS);

      expect(result.errors).toBeUndefined();
      expect(result.data?.dashboardStats).toMatchObject({
        totalResources: 4,
        healthyResources: 2,
        warningResources: 1,
        criticalResources: 1,
      });

      const byTypeMap = Object.fromEntries(
        result.data!.dashboardStats.byType.map((item) => [item.type, item.count])
      );
      expect(byTypeMap).toEqual({
        COMPUTE: 1,
        DATABASE: 1,
        STORAGE: 1,
        NETWORK: 0,
        KUBERNETES: 1,
      });

      const byEnvMap = Object.fromEntries(
        result.data!.dashboardStats.byEnvironment.map((item) => [
          item.environment,
          item.count,
        ])
      );
      expect(byEnvMap).toEqual({
        PRODUCTION: 2,
        STAGING: 1,
        DEVELOPMENT: 1,
      });
    });

    it("returns recent activity events with linked resource details and respects limit", async () => {
      const result = await execute<{
        recentActivity: Array<{
          id: string;
          resource: { id: string; name: string };
        }>;
      }>(GET_RECENT_ACTIVITY, { limit: 1 });

      expect(result.errors).toBeUndefined();
      expect(result.data?.recentActivity).toHaveLength(1);
      expect(result.data?.recentActivity[0].id).toBe("test-evt-2");
      expect(result.data?.recentActivity[0].resource.name).toBe("stg-ingest-worker");
    });
  });

  describe("Mutations & validation", () => {
    it("creates a resource and atomically records a CREATED activity event", async () => {
      const result = await execute<{
        createResource: {
          id: string;
          name: string;
          status: string;
          provider: string;
          activities: Array<{ action: string; newStatus: string }>;
        };
      }>(CREATE_RESOURCE, {
        input: {
          name: "prod-edge-proxy-09",
          type: "NETWORK",
          environment: "PRODUCTION",
          region: "us-east-1",
          provider: "AWS",
          ipAddress: "10.0.9.9",
          cpuUsage: 21.5,
          memoryUsage: 34.0,
          description: "Edge reverse proxy node",
        },
      });

      expect(result.errors).toBeUndefined();
      const created = result.data!.createResource;
      expect(created.name).toBe("prod-edge-proxy-09");
      expect(created.status).toBe("HEALTHY");
      expect(created.activities).toHaveLength(1);
      expect(created.activities[0]).toMatchObject({
        action: "CREATED",
        newStatus: "HEALTHY",
      });

      const persistedCount = await prisma.resource.count();
      expect(persistedCount).toBe(5);
    });

    it("rejects invalid createResource input with BAD_USER_INPUT", async () => {
      const result = await execute(CREATE_RESOURCE, {
        input: {
          name: "bad name with spaces!",
          type: "COMPUTE",
          environment: "PRODUCTION",
          region: "INVALID_REGION!",
          cpuUsage: 150,
        },
      });

      expect(result.errors).toBeDefined();
      expect(result.errors?.[0].extensions?.code).toBe("BAD_USER_INPUT");
      expect(result.errors?.[0].extensions?.validationErrors).toBeDefined();
    });

    it("rejects duplicate resource names with CONFLICT", async () => {
      const result = await execute(CREATE_RESOURCE, {
        input: {
          name: "prod-api-cluster-01",
          type: "KUBERNETES",
          environment: "PRODUCTION",
          region: "us-east-1",
        },
      });

      expect(result.errors).toBeDefined();
      expect(result.errors?.[0].extensions?.code).toBe("CONFLICT");
    });

    it("updates resource status and records a linked STATUS_CHANGED activity event", async () => {
      const result = await execute<{
        updateResourceStatus: {
          id: string;
          status: string;
          activities: Array<{
            action: string;
            previousStatus: string | null;
            newStatus: string;
            message: string;
          }>;
        };
      }>(UPDATE_RESOURCE_STATUS, {
        id: "test-res-2",
        status: "HEALTHY",
        message: "Replication lag cleared after index rebuild.",
      });

      expect(result.errors).toBeUndefined();
      const updated = result.data!.updateResourceStatus;
      expect(updated.status).toBe("HEALTHY");
      expect(updated.activities[0]).toMatchObject({
        action: "STATUS_CHANGED",
        previousStatus: "WARNING",
        newStatus: "HEALTHY",
        message: "Replication lag cleared after index rebuild.",
      });

      const dbEvents = await prisma.activityEvent.findMany({
        where: { resourceId: "test-res-2" },
      });
      expect(dbEvents).toHaveLength(1);
      expect(dbEvents[0].newStatus).toBe("HEALTHY");
    });

    it("returns NOT_FOUND when updating a nonexistent resource ID", async () => {
      const result = await execute(UPDATE_RESOURCE_STATUS, {
        id: "nonexistent-id-999",
        status: "CRITICAL",
        message: "Attempted update on missing resource",
      });

      expect(result.errors).toBeDefined();
      expect(result.errors?.[0].extensions?.code).toBe("NOT_FOUND");
    });
  });
});

