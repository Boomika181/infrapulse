import type { PrismaClient, Role } from "@prisma/client";
import {
  InvalidTokenAuthError,
  TokenExpiredAuthError,
  verifyAccessToken,
} from "./auth/jwt.js";
import {
  createGraphQLLoaders,
  type GraphQLLoaders,
} from "./graphql/loaders.js";

export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  isActive: boolean;
}

export interface GraphQLContext {
  prisma: PrismaClient;
  loaders: GraphQLLoaders;
  currentUser: AuthenticatedUser | null;
  authError: string | null;
}

export async function createGraphQLContext(
  prisma: PrismaClient,
  authorizationHeader?: string | null
): Promise<GraphQLContext> {
  const loaders = createGraphQLLoaders(prisma);

  if (!authorizationHeader || authorizationHeader.trim().length === 0) {
    return {
      prisma,
      loaders,
      currentUser: null,
      authError: null,
    };
  }

  const trimmed = authorizationHeader.trim();
  if (!trimmed.toLowerCase().startsWith("bearer ")) {
    return {
      prisma,
      loaders,
      currentUser: null,
      authError: "Invalid authorization header format.",
    };
  }

  const token = trimmed.slice(7).trim();
  if (!token) {
    return {
      prisma,
      loaders,
      currentUser: null,
      authError: "Invalid authentication token.",
    };
  }

  try {
    const payload = verifyAccessToken(token);
    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
      },
    });

    if (!user) {
      return {
        prisma,
        loaders,
        currentUser: null,
        authError: "Authentication token refers to an account that no longer exists.",
      };
    }

    if (!user.isActive) {
      return {
        prisma,
        loaders,
        currentUser: null,
        authError: "This account has been deactivated.",
      };
    }

    return {
      prisma,
      loaders,
      currentUser: user,
      authError: null,
    };
  } catch (error) {
    if (
      error instanceof TokenExpiredAuthError ||
      error instanceof InvalidTokenAuthError
    ) {
      return {
        prisma,
        loaders,
        currentUser: null,
        authError: error.message,
      };
    }
    return {
      prisma,
      loaders,
      currentUser: null,
      authError: "Unable to verify authentication token.",
    };
  }
}
