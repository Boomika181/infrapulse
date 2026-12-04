import { Role, type User } from "@prisma/client";
import { requireAdmin, requireAuth } from "../../auth/authorization.js";
import { signAccessToken } from "../../auth/jwt.js";
import { hashPassword, verifyPassword } from "../../auth/password.js";
import type { GraphQLContext } from "../../context.js";
import {
  badUserInputError,
  conflictError,
  handleResolverError,
  notFoundError,
  unauthenticatedError,
} from "../errors.js";
import {
  loginInputSchema,
  registerInputSchema,
  setUserActiveSchema,
  updateUserRoleSchema,
} from "../validation/auth.validation.js";
import { validateInput } from "../validation/resource.validation.js";

// Transaction-scoped advisory lock key ensuring first-user ADMIN assignment is atomic
const FIRST_ADMIN_LOCK_KEY = 74829106;

const USER_PUBLIC_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} as const;

type PublicUser = Omit<User, "passwordHash">;

export const authResolvers = {
  Query: {
    me: async (_parent: unknown, _args: unknown, ctx: GraphQLContext) => {
      try {
        const authUser = requireAuth(ctx);
        const user = await ctx.prisma.user.findUnique({
          where: { id: authUser.id },
          select: USER_PUBLIC_SELECT,
        });
        if (!user) {
          throw unauthenticatedError("Authenticated user no longer exists.");
        }
        return user;
      } catch (error) {
        handleResolverError(error, "Failed to load current user profile.");
      }
    },

    users: async (_parent: unknown, _args: unknown, ctx: GraphQLContext) => {
      try {
        requireAdmin(ctx);
        return await ctx.prisma.user.findMany({
          select: USER_PUBLIC_SELECT,
          orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        });
      } catch (error) {
        handleResolverError(error, "Failed to load user accounts.");
      }
    },
  },

  Mutation: {
    register: async (
      _parent: unknown,
      args: { input: unknown },
      ctx: GraphQLContext
    ) => {
      try {
        const input = validateInput(registerInputSchema, args.input);
        const passwordHash = await hashPassword(input.password);

        const createdUser = await ctx.prisma.$transaction(async (tx) => {
          // Serialize first-user check inside transaction to prevent race condition
          await tx.$executeRaw`SELECT pg_advisory_xact_lock(${FIRST_ADMIN_LOCK_KEY})`;

          const existing = await tx.user.findUnique({
            where: { email: input.email },
            select: { id: true },
          });

          if (existing) {
            throw conflictError("An account with this email already exists.");
          }

          const userCount = await tx.user.count();
          const assignedRole = userCount === 0 ? Role.ADMIN : Role.VIEWER;

          return tx.user.create({
            data: {
              name: input.name,
              email: input.email,
              passwordHash,
              role: assignedRole,
              isActive: true,
            },
            select: USER_PUBLIC_SELECT,
          });
        });

        const accessToken = signAccessToken(createdUser.id);
        return {
          accessToken,
          user: createdUser,
        };
      } catch (error) {
        handleResolverError(error, "Failed to register account.");
      }
    },

    login: async (
      _parent: unknown,
      args: { email: unknown; password: unknown },
      ctx: GraphQLContext
    ) => {
      try {
        const input = validateInput(loginInputSchema, args);

        const user = await ctx.prisma.user.findUnique({
          where: { email: input.email },
        });

        if (!user) {
          throw unauthenticatedError("Invalid email or password.");
        }

        const passwordMatches = await verifyPassword(
          input.password,
          user.passwordHash
        );

        if (!passwordMatches) {
          throw unauthenticatedError("Invalid email or password.");
        }

        if (!user.isActive) {
          throw unauthenticatedError(
            "This account has been deactivated. Contact an administrator."
          );
        }

        const accessToken = signAccessToken(user.id);
        const publicUser: PublicUser = {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          isActive: user.isActive,
          createdAt: user.createdAt,
          updatedAt: user.updatedAt,
        };

        return {
          accessToken,
          user: publicUser,
        };
      } catch (error) {
        handleResolverError(error, "Failed to sign in.");
      }
    },

    updateUserRole: async (
      _parent: unknown,
      args: { id: unknown; role: unknown },
      ctx: GraphQLContext
    ) => {
      try {
        requireAdmin(ctx);
        const input = validateInput(updateUserRoleSchema, args);

        return await ctx.prisma.$transaction(async (tx) => {
          const target = await tx.user.findUnique({
            where: { id: input.id },
            select: USER_PUBLIC_SELECT,
          });

          if (!target) {
            throw notFoundError(`User with ID "${input.id}" was not found.`);
          }

          if (target.role === Role.ADMIN && input.role !== Role.ADMIN && target.isActive) {
            const activeAdmins = await tx.user.count({
              where: { role: Role.ADMIN, isActive: true },
            });
            if (activeAdmins <= 1) {
              throw badUserInputError(
                "Cannot demote the last active administrator."
              );
            }
          }

          return tx.user.update({
            where: { id: input.id },
            data: { role: input.role },
            select: USER_PUBLIC_SELECT,
          });
        });
      } catch (error) {
        handleResolverError(error, "Failed to update user role.");
      }
    },

    setUserActive: async (
      _parent: unknown,
      args: { id: unknown; isActive: unknown },
      ctx: GraphQLContext
    ) => {
      try {
        requireAdmin(ctx);
        const input = validateInput(setUserActiveSchema, args);

        return await ctx.prisma.$transaction(async (tx) => {
          const target = await tx.user.findUnique({
            where: { id: input.id },
            select: USER_PUBLIC_SELECT,
          });

          if (!target) {
            throw notFoundError(`User with ID "${input.id}" was not found.`);
          }

          if (target.role === Role.ADMIN && target.isActive && !input.isActive) {
            const activeAdmins = await tx.user.count({
              where: { role: Role.ADMIN, isActive: true },
            });
            if (activeAdmins <= 1) {
              throw badUserInputError(
                "Cannot deactivate the last active administrator."
              );
            }
          }

          return tx.user.update({
            where: { id: input.id },
            data: { isActive: input.isActive },
            select: USER_PUBLIC_SELECT,
          });
        });
      } catch (error) {
        handleResolverError(error, "Failed to update user active status.");
      }
    },
  },

  User: {
    createdAt: (parent: PublicUser) => parent.createdAt.toISOString(),
    updatedAt: (parent: PublicUser) => parent.updatedAt.toISOString(),
  },
};

