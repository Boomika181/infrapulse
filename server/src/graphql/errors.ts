import { Prisma } from "@prisma/client";
import { GraphQLError } from "graphql";

export function badUserInputError(
  message: string,
  validationErrors?: Record<string, string[]>
): GraphQLError {
  return new GraphQLError(message, {
    extensions: {
      code: "BAD_USER_INPUT",
      ...(validationErrors ? { validationErrors } : {}),
    },
  });
}

export function unauthenticatedError(message: string): GraphQLError {
  return new GraphQLError(message, {
    extensions: {
      code: "UNAUTHENTICATED",
    },
  });
}

export function forbiddenError(message: string): GraphQLError {
  return new GraphQLError(message, {
    extensions: {
      code: "FORBIDDEN",
    },
  });
}

export function notFoundError(message: string): GraphQLError {
  return new GraphQLError(message, {
    extensions: {
      code: "NOT_FOUND",
    },
  });
}

export function conflictError(message: string): GraphQLError {
  return new GraphQLError(message, {
    extensions: {
      code: "CONFLICT",
    },
  });
}

export function handleResolverError(error: unknown, fallbackMessage: string): never {
  if (error instanceof GraphQLError) {
    throw error;
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      throw conflictError("A resource with this unique identifier already exists.");
    }
    if (error.code === "P2025") {
      throw notFoundError("The requested record could not be found.");
    }
  }

  console.error("[GraphQL Resolver Error]", error);
  throw new GraphQLError(fallbackMessage, {
    extensions: {
      code: "INTERNAL_SERVER_ERROR",
    },
  });
}

