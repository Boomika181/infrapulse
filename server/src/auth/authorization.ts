import { Role } from "@prisma/client";
import type { AuthenticatedUser, GraphQLContext } from "../context.js";
import { forbiddenError, unauthenticatedError } from "../graphql/errors.js";

export function requireAuth(ctx: GraphQLContext): AuthenticatedUser {
  if (ctx.authError) {
    throw unauthenticatedError(ctx.authError);
  }
  if (!ctx.currentUser) {
    throw unauthenticatedError("Authentication is required to access this resource.");
  }
  if (!ctx.currentUser.isActive) {
    throw unauthenticatedError("Your account has been deactivated.");
  }
  return ctx.currentUser;
}

export function requireRole(
  ctx: GraphQLContext,
  allowedRoles: Role[]
): AuthenticatedUser {
  const user = requireAuth(ctx);
  if (!allowedRoles.includes(user.role)) {
    throw forbiddenError(
      "You do not have permission to perform this action."
    );
  }
  return user;
}

export function requireAdmin(ctx: GraphQLContext): AuthenticatedUser {
  return requireRole(ctx, [Role.ADMIN]);
}

