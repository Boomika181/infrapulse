import type { ApolloServer } from "@apollo/server";
import type { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { signAccessToken } from "../auth/jwt.js";
import { createGraphQLContext, type GraphQLContext } from "../context.js";
import { createApolloServer } from "../server.js";
import {
  createTestPrismaClient,
  getIsolatedTestDatabaseUrl,
  resetAndSeedTestDb,
  syncTestSchema,
} from "./testDb.js";

const REGISTER = `#graphql
  mutation Register($input: RegisterInput!) {
    register(input: $input) {
      accessToken
      user {
        id
        name
        email
        role
        isActive
      }
    }
  }
`;

const LOGIN = `#graphql
  mutation Login($email: String!, $password: String!) {
    login(email: $email, password: $password) {
      accessToken
      user {
        id
        name
        email
        role
      }
    }
  }
`;

const ME = `#graphql
  query Me {
    me {
      id
      name
      email
      role
      isActive
    }
  }
`;

const DASHBOARD_STATS = `#graphql
  query Stats {
    dashboardStats {
      totalResources
    }
  }
`;

const UPDATE_STATUS = `#graphql
  mutation UpdateStatus($id: ID!, $status: ResourceStatus!, $message: String) {
    updateResourceStatus(id: $id, status: $status, message: $message) {
      id
      status
      activities(limit: 1) {
        actor
        actorUserId
        actorUser {
          id
          email
          role
        }
        message
      }
    }
  }
`;

const SET_USER_ACTIVE = `#graphql
  mutation SetUserActive($id: ID!, $isActive: Boolean!) {
    setUserActive(id: $id, isActive: $isActive) {
      id
      isActive
    }
  }
`;

describe("Authentication, JWT & RBAC Integration Tests", () => {
  let server: ApolloServer<GraphQLContext>;
  let prisma: PrismaClient;

  beforeAll(async () => {
    const testDatabaseUrl = getIsolatedTestDatabaseUrl();
    syncTestSchema(testDatabaseUrl);
    prisma = createTestPrismaClient(testDatabaseUrl);
    server = createApolloServer();
    await server.start();
  });

  beforeEach(async () => {
    await resetAndSeedTestDb(prisma);
  });

  afterAll(async () => {
    await server.stop();
    await prisma.$disconnect();
  });

  async function execute<TData = Record<string, unknown>>(
    query: string,
    variables?: Record<string, unknown>,
    authHeader?: string
  ) {
    const response = await server.executeOperation<TData>(
      { query, variables },
      { contextValue: await createGraphQLContext(prisma, authHeader) }
    );
    expect(response.body.kind).toBe("single");
    if (response.body.kind !== "single") {
      throw new Error("Expected single GraphQL result");
    }
    return response.body.singleResult;
  }

  it("assigns ADMIN to first registered account, hashes password, and assigns VIEWER to subsequent accounts", async () => {
    const first = await execute<{
      register: { accessToken: string; user: { id: string; email: string; role: string } };
    }>(REGISTER, {
      input: {
        name: "First Admin",
        email: "  Admin@InfraPulse.dev ",
        password: "StrongPassword123!",
      },
    });

    expect(first.errors).toBeUndefined();
    expect(first.data?.register.user.role).toBe("ADMIN");
    expect(first.data?.register.user.email).toBe("admin@infrapulse.dev");
    expect(first.data?.register.accessToken).toBeTruthy();

    // Verify password is stored as bcrypt hash, never plaintext
    const dbAdmin = await prisma.user.findUniqueOrThrow({
      where: { id: first.data!.register.user.id },
    });
    expect(dbAdmin.passwordHash).not.toBe("StrongPassword123!");
    expect(dbAdmin.passwordHash.startsWith("$2")).toBe(true);

    // Second registration must default to VIEWER
    const second = await execute<{
      register: { accessToken: string; user: { id: string; role: string } };
    }>(REGISTER, {
      input: {
        name: "Regular Viewer",
        email: "viewer@infrapulse.dev",
        password: "ViewerPassword123!",
      },
    });

    expect(second.errors).toBeUndefined();
    expect(second.data?.register.user.role).toBe("VIEWER");
  });

  it("prevents privilege escalation if a client attempts to send role in RegisterInput", async () => {
    const res = await execute(REGISTER, {
      input: {
        name: "Attacker",
        email: "attacker@infrapulse.dev",
        password: "StrongPassword123!",
        role: "ADMIN",
      },
    });

    expect(res.errors).toBeDefined();
    expect(res.errors?.[0].extensions?.code).toBe("BAD_USER_INPUT");
  });

  it("authenticates valid credentials and hides email existence on invalid credentials", async () => {
    await execute(REGISTER, {
      input: {
        name: "Login Admin",
        email: "login@infrapulse.dev",
        password: "ValidPassword123!",
      },
    });

    const ok = await execute<{
      login: { accessToken: string; user: { email: string } };
    }>(LOGIN, {
      email: "LOGIN@INFRAPULSE.DEV",
      password: "ValidPassword123!",
    });
    expect(ok.errors).toBeUndefined();
    expect(ok.data?.login.accessToken).toBeTruthy();
    expect(ok.data?.login.user.email).toBe("login@infrapulse.dev");

    const wrongPass = await execute(LOGIN, {
      email: "login@infrapulse.dev",
      password: "WrongPassword!",
    });
    const unknownEmail = await execute(LOGIN, {
      email: "nobody@infrapulse.dev",
      password: "ValidPassword123!",
    });

    expect(wrongPass.errors?.[0].extensions?.code).toBe("UNAUTHENTICATED");
    expect(unknownEmail.errors?.[0].extensions?.code).toBe("UNAUTHENTICATED");
    expect(wrongPass.errors?.[0].message).toBe(unknownEmail.errors?.[0].message);
  });

  it("rejects missing, invalid, and expired JWT tokens", async () => {
    const first = await execute<{
      register: { accessToken: string; user: { id: string } };
    }>(REGISTER, {
      input: {
        name: "Token Admin",
        email: "token@infrapulse.dev",
        password: "TokenPassword123!",
      },
    });
    const userId = first.data!.register.user.id;

    // Missing token
    const unauth = await execute(ME);
    expect(unauth.errors?.[0].extensions?.code).toBe("UNAUTHENTICATED");

    // Invalid token
    const invalid = await execute(ME, undefined, "Bearer not.a.valid.jwt");
    expect(invalid.errors?.[0].extensions?.code).toBe("UNAUTHENTICATED");

    // Expired token
    const expiredToken = signAccessToken(userId, -10);
    const expired = await execute(ME, undefined, `Bearer ${expiredToken}`);
    expect(expired.errors?.[0].extensions?.code).toBe("UNAUTHENTICATED");
    expect(expired.errors?.[0].message).toMatch(/expired/i);

    // Valid token
    const valid = await execute<{ me: { id: string; role: string } }>(
      ME,
      undefined,
      `Bearer ${first.data!.register.accessToken}`
    );
    expect(valid.errors).toBeUndefined();
    expect(valid.data?.me).toMatchObject({ id: userId, role: "ADMIN" });
  });

  it("enforces RBAC: ADMIN can mutate and records actorUserId; VIEWER can read but gets FORBIDDEN on mutations", async () => {
    const adminReg = await execute<{
      register: { accessToken: string; user: { id: string; email: string } };
    }>(REGISTER, {
      input: {
        name: "RBAC Admin",
        email: "rbac-admin@infrapulse.dev",
        password: "AdminPassword123!",
      },
    });
    const viewerReg = await execute<{
      register: { accessToken: string; user: { id: string } };
    }>(REGISTER, {
      input: {
        name: "RBAC Viewer",
        email: "rbac-viewer@infrapulse.dev",
        password: "ViewerPassword123!",
      },
    });

    const adminAuth = `Bearer ${adminReg.data!.register.accessToken}`;
    const viewerAuth = `Bearer ${viewerReg.data!.register.accessToken}`;

    // VIEWER can read dashboard
    const viewerStats = await execute<{ dashboardStats: { totalResources: number } }>(
      DASHBOARD_STATS,
      undefined,
      viewerAuth
    );
    expect(viewerStats.errors).toBeUndefined();
    expect(viewerStats.data?.dashboardStats.totalResources).toBe(4);

    // VIEWER cannot update resource status (backend enforces FORBIDDEN)
    const viewerMutation = await execute(
      UPDATE_STATUS,
      { id: "test-res-2", status: "HEALTHY", message: "Viewer attempt" },
      viewerAuth
    );
    expect(viewerMutation.errors?.[0].extensions?.code).toBe("FORBIDDEN");

    // ADMIN can update resource status and ActivityEvent links to authenticated user
    const adminMutation = await execute<{
      updateResourceStatus: {
        status: string;
        activities: Array<{
          actor: string;
          actorUserId: string;
          actorUser: { id: string; email: string; role: string } | null;
        }>;
      };
    }>(
      UPDATE_STATUS,
      { id: "test-res-2", status: "HEALTHY", message: "Verified healthy by admin" },
      adminAuth
    );
    expect(adminMutation.errors).toBeUndefined();
    expect(adminMutation.data?.updateResourceStatus.status).toBe("HEALTHY");
    expect(adminMutation.data?.updateResourceStatus.activities[0]).toMatchObject({
      actor: "rbac-admin@infrapulse.dev",
      actorUserId: adminReg.data!.register.user.id,
      actorUser: {
        id: adminReg.data!.register.user.id,
        email: "rbac-admin@infrapulse.dev",
        role: "ADMIN",
      },
    });
  });

  it("blocks deactivating the last active ADMIN and immediately rejects tokens of deactivated users", async () => {
    const adminReg = await execute<{
      register: { accessToken: string; user: { id: string } };
    }>(REGISTER, {
      input: {
        name: "Sole Admin",
        email: "sole-admin@infrapulse.dev",
        password: "AdminPassword123!",
      },
    });
    const viewerReg = await execute<{
      register: { accessToken: string; user: { id: string } };
    }>(REGISTER, {
      input: {
        name: "Deactivate Viewer",
        email: "deact-viewer@infrapulse.dev",
        password: "ViewerPassword123!",
      },
    });

    const adminAuth = `Bearer ${adminReg.data!.register.accessToken}`;
    const viewerAuth = `Bearer ${viewerReg.data!.register.accessToken}`;

    // Cannot deactivate last active ADMIN
    const selfDeact = await execute(
      SET_USER_ACTIVE,
      { id: adminReg.data!.register.user.id, isActive: false },
      adminAuth
    );
    expect(selfDeact.errors?.[0].extensions?.code).toBe("BAD_USER_INPUT");

    // ADMIN deactivates VIEWER
    const deactViewer = await execute<{ setUserActive: { isActive: boolean } }>(
      SET_USER_ACTIVE,
      { id: viewerReg.data!.register.user.id, isActive: false },
      adminAuth
    );
    expect(deactViewer.errors).toBeUndefined();
    expect(deactViewer.data?.setUserActive.isActive).toBe(false);

    // VIEWER's existing token is immediately rejected
    const viewerMe = await execute(ME, undefined, viewerAuth);
    expect(viewerMe.errors?.[0].extensions?.code).toBe("UNAUTHENTICATED");
  });
});

