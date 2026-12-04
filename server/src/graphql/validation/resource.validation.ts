import { Environment, ResourceStatus, ResourceType } from "@prisma/client";
import { z, type ZodSchema } from "zod";
import { badUserInputError } from "../errors.js";

const RESOURCE_NAME_REGEX = /^[a-zA-Z0-9][a-zA-Z0-9._-]{2,63}$/;
const REGION_REGEX = /^[a-z0-9-]{2,32}$/;

export const MAX_PAGE_SIZE = 50;
export const DEFAULT_PAGE_SIZE = 10;

export const paginationSchema = z
  .object({
    limit: z
      .number()
      .int("Pagination limit must be an integer")
      .min(1, "Pagination limit must be at least 1")
      .max(
        MAX_PAGE_SIZE,
        `Pagination limit cannot exceed ${MAX_PAGE_SIZE}`
      )
      .optional()
      .nullable(),
    offset: z
      .number()
      .int("Pagination offset must be an integer")
      .min(0, "Pagination offset cannot be negative")
      .optional()
      .nullable(),
  })
  .optional()
  .nullable();

export const resourceSortFieldEnum = z.enum([
  "NAME",
  "STATUS",
  "TYPE",
  "ENVIRONMENT",
  "CREATED_AT",
]);

export const sortOrderEnum = z.enum(["ASC", "DESC"]);

export const resourceSortSchema = z
  .object({
    field: resourceSortFieldEnum.optional().nullable(),
    order: sortOrderEnum.optional().nullable(),
  })
  .optional()
  .nullable();

export const resourceFilterSchema = z
  .object({
    status: z.nativeEnum(ResourceStatus).optional().nullable(),
    type: z.nativeEnum(ResourceType).optional().nullable(),
    environment: z.nativeEnum(Environment).optional().nullable(),
    search: z.string().trim().max(100).optional().nullable(),
  })
  .optional()
  .nullable();

export const resourceIdSchema = z
  .string()
  .trim()
  .min(1, "Resource ID is required")
  .max(64, "Resource ID is too long");

export const createResourceSchema = z.object({
  name: z
    .string()
    .trim()
    .regex(
      RESOURCE_NAME_REGEX,
      "Name must be 3-64 characters, start with an alphanumeric character, and contain only letters, numbers, dots, underscores, or hyphens"
    ),
  type: z.nativeEnum(ResourceType),
  status: z.nativeEnum(ResourceStatus).optional().default(ResourceStatus.HEALTHY),
  environment: z.nativeEnum(Environment),
  region: z
    .string()
    .trim()
    .regex(
      REGION_REGEX,
      "Region must be 2-32 lowercase alphanumeric characters or hyphens (e.g. us-east-1)"
    ),
  provider: z
    .string()
    .trim()
    .min(2, "Provider must be at least 2 characters")
    .max(32, "Provider must be at most 32 characters")
    .optional()
    .default("AWS"),
  ipAddress: z
    .string()
    .trim()
    .ip({ message: "IP address must be a valid IPv4 or IPv6 address" })
    .optional()
    .nullable(),
  cpuUsage: z
    .number()
    .min(0, "CPU usage cannot be negative")
    .max(100, "CPU usage cannot exceed 100%")
    .optional()
    .nullable(),
  memoryUsage: z
    .number()
    .min(0, "Memory usage cannot be negative")
    .max(100, "Memory usage cannot exceed 100%")
    .optional()
    .nullable(),
  uptimePercent: z
    .number()
    .min(0, "Uptime percent cannot be negative")
    .max(100, "Uptime percent cannot exceed 100%")
    .optional()
    .default(100),
  description: z
    .string()
    .trim()
    .max(500, "Description must be at most 500 characters")
    .optional()
    .nullable(),
});

export const updateResourceStatusSchema = z.object({
  id: resourceIdSchema,
  status: z.nativeEnum(ResourceStatus),
  message: z
    .string()
    .trim()
    .min(1, "Status update message cannot be empty when provided")
    .max(500, "Status update message must be at most 500 characters")
    .optional()
    .nullable(),
});

export const activityLimitSchema = z
  .number()
  .int("Limit must be an integer")
  .min(1, "Limit must be at least 1")
  .max(100, "Limit cannot exceed 100")
  .optional()
  .default(10);

export const telemetryLimitSchema = z
  .number()
  .int("Limit must be an integer")
  .min(1, "Limit must be at least 1")
  .max(200, "Limit cannot exceed 200")
  .optional()
  .default(30);

export function validateInput<T>(schema: ZodSchema<T>, data: unknown): T {
  const result = schema.safeParse(data);
  if (!result.success) {
    const flattened = result.error.flatten();
    const fieldErrors: Record<string, string[]> = {};
    for (const [key, messages] of Object.entries(flattened.fieldErrors)) {
      if (Array.isArray(messages) && messages.length > 0) {
        fieldErrors[key] = messages.map(String);
      }
    }
    const firstIssue = result.error.issues[0];
    const summary = firstIssue
      ? `Invalid input${firstIssue.path.length ? ` (${firstIssue.path.join(".")})` : ""}: ${firstIssue.message}`
      : "Invalid input provided.";

    throw badUserInputError(summary, Object.keys(fieldErrors).length ? fieldErrors : undefined);
  }
  return result.data;
}
