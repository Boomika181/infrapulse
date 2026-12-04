import { Role } from "@prisma/client";
import { z } from "zod";
import { resourceIdSchema } from "./resource.validation.js";

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export const registerInputSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Name must be at least 2 characters")
      .max(80, "Name must be at most 80 characters"),
    email: z
      .string()
      .trim()
      .email("Please enter a valid email address")
      .max(254, "Email address is too long")
      .transform(normalizeEmail),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(128, "Password must be at most 128 characters"),
  })
  .strict();

export const loginInputSchema = z.object({
  email: z
    .string()
    .trim()
    .email("Please enter a valid email address")
    .max(254, "Email address is too long")
    .transform(normalizeEmail),
  password: z
    .string()
    .min(1, "Password is required")
    .max(128, "Password is too long"),
});

export const updateUserRoleSchema = z.object({
  id: resourceIdSchema,
  role: z.nativeEnum(Role),
});

export const setUserActiveSchema = z.object({
  id: resourceIdSchema,
  isActive: z.boolean(),
});
