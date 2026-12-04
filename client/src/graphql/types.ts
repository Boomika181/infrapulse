export type Role = "ADMIN" | "VIEWER";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AuthPayload {
  accessToken: string;
  user: AuthUser;
}

export interface GetMeData {
  me: AuthUser;
}

export interface GetUsersData {
  users: AuthUser[];
}

export interface LoginData {
  login: AuthPayload;
}

export interface LoginVariables {
  email: string;
  password: string;
}

export interface RegisterData {
  register: AuthPayload;
}

export interface RegisterVariables {
  input: {
    name: string;
    email: string;
    password: string;
  };
}

export interface UpdateUserRoleData {
  updateUserRole: AuthUser;
}

export interface UpdateUserRoleVariables {
  id: string;
  role: Role;
}

export interface SetUserActiveData {
  setUserActive: AuthUser;
}

export interface SetUserActiveVariables {
  id: string;
  isActive: boolean;
}

export type ResourceStatus = "HEALTHY" | "WARNING" | "CRITICAL";

export type ResourceType =
  | "COMPUTE"
  | "DATABASE"
  | "STORAGE"
  | "NETWORK"
  | "KUBERNETES";

export type Environment = "PRODUCTION" | "STAGING" | "DEVELOPMENT";

export type ActivityAction =
  | "CREATED"
  | "STATUS_CHANGED"
  | "HEALTH_CHECK"
  | "CONFIG_UPDATED";

export interface ResourceSummary {
  id: string;
  name: string;
  type: ResourceType;
  status: ResourceStatus;
  environment: Environment;
  region: string;
  provider: string;
  uptimePercent: number;
  lastCheckedAt: string;
}

export interface ActivityEvent {
  id: string;
  resourceId: string;
  action: ActivityAction;
  previousStatus: ResourceStatus | null;
  newStatus: ResourceStatus;
  message: string;
  actor: string;
  createdAt: string;
  resource?: {
    id: string;
    name: string;
    type?: ResourceType;
    status?: ResourceStatus;
    environment?: Environment;
    region?: string;
  };
}

export interface ResourceDetail extends ResourceSummary {
  ipAddress: string | null;
  cpuUsage: number | null;
  memoryUsage: number | null;
  description: string | null;
  createdAt: string;
  updatedAt: string;
  activities: ActivityEvent[];
}

export interface StatusBreakdown {
  status: ResourceStatus;
  count: number;
}

export interface TypeBreakdown {
  type: ResourceType;
  count: number;
}

export interface EnvironmentBreakdown {
  environment: Environment;
  count: number;
}

export interface DashboardStats {
  totalResources: number;
  healthyResources: number;
  warningResources: number;
  criticalResources: number;
  byStatus: StatusBreakdown[];
  byType: TypeBreakdown[];
  byEnvironment: EnvironmentBreakdown[];
  lastMonitoringCheckAt: string | null;
  telemetryReadingsCount: number;
}

export interface TelemetryReading {
  id: string;
  resourceId: string;
  cpuUsage: number;
  memoryUsage: number;
  recordedAt: string;
}

export interface GetTelemetryHistoryData {
  telemetryHistory: TelemetryReading[];
}

export interface GetTelemetryHistoryVariables {
  resourceId: string;
  limit?: number;
}

export interface GetLatestTelemetryData {
  latestTelemetry: TelemetryReading | null;
}

export interface GetLatestTelemetryVariables {
  resourceId: string;
}

export interface ResourceFilterInput {
  status?: ResourceStatus;
  type?: ResourceType;
  environment?: Environment;
  search?: string;
}

export interface GetDashboardStatsData {
  dashboardStats: DashboardStats;
}

export type ResourceSortField =
  | "NAME"
  | "STATUS"
  | "TYPE"
  | "ENVIRONMENT"
  | "CREATED_AT";

export type SortOrder = "ASC" | "DESC";

export interface PaginationInput {
  limit?: number;
  offset?: number;
}

export interface ResourceSortInput {
  field?: ResourceSortField;
  order?: SortOrder;
}

export interface PaginatedResources {
  items: ResourceSummary[];
  totalCount: number;
  limit: number;
  offset: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface GetResourcesData {
  resources: PaginatedResources;
}

export interface GetResourcesVariables {
  filter?: ResourceFilterInput;
  pagination?: PaginationInput;
  sort?: ResourceSortInput;
}

export interface GetResourceData {
  resource: ResourceDetail | null;
}

export interface GetResourceVariables {
  id: string;
}

export interface GetRecentActivityData {
  recentActivity: ActivityEvent[];
}

export interface GetRecentActivityVariables {
  limit?: number;
}

export interface UpdateResourceStatusData {
  updateResourceStatus: ResourceDetail;
}

export interface UpdateResourceStatusVariables {
  id: string;
  status: ResourceStatus;
  message: string;
}

