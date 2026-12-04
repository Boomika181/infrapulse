export const typeDefs = `#graphql
  enum ResourceStatus {
    HEALTHY
    WARNING
    CRITICAL
  }

  enum ResourceType {
    COMPUTE
    DATABASE
    STORAGE
    NETWORK
    KUBERNETES
  }

  enum Environment {
    PRODUCTION
    STAGING
    DEVELOPMENT
  }

  enum ActivityAction {
    CREATED
    STATUS_CHANGED
    HEALTH_CHECK
    CONFIG_UPDATED
  }

  enum ResourceSortField {
    NAME
    STATUS
    TYPE
    ENVIRONMENT
    CREATED_AT
  }

  enum SortOrder {
    ASC
    DESC
  }

  enum Role {
    ADMIN
    VIEWER
  }

  type User {
    id: ID!
    name: String!
    email: String!
    role: Role!
    isActive: Boolean!
    createdAt: String!
    updatedAt: String!
  }

  type AuthPayload {
    accessToken: String!
    user: User!
  }

  input RegisterInput {
    name: String!
    email: String!
    password: String!
  }

  type Resource {
    id: ID!
    name: String!
    type: ResourceType!
    status: ResourceStatus!
    environment: Environment!
    region: String!
    provider: String!
    ipAddress: String
    cpuUsage: Float
    memoryUsage: Float
    uptimePercent: Float!
    description: String
    lastCheckedAt: String!
    createdAt: String!
    updatedAt: String!
    activities(limit: Int): [ActivityEvent!]!
  }

  type ActivityEvent {
    id: ID!
    resourceId: ID!
    resource: Resource!
    action: ActivityAction!
    previousStatus: ResourceStatus
    newStatus: ResourceStatus!
    message: String!
    actor: String!
    actorUserId: ID
    actorUser: User
    createdAt: String!
  }

  type TelemetryReading {
    id: ID!
    resourceId: ID!
    cpuUsage: Float!
    memoryUsage: Float!
    recordedAt: String!
  }

  type StatusBreakdown {
    status: ResourceStatus!
    count: Int!
  }

  type TypeBreakdown {
    type: ResourceType!
    count: Int!
  }

  type EnvironmentBreakdown {
    environment: Environment!
    count: Int!
  }

  type DashboardStats {
    totalResources: Int!
    healthyResources: Int!
    warningResources: Int!
    criticalResources: Int!
    byStatus: [StatusBreakdown!]!
    byType: [TypeBreakdown!]!
    byEnvironment: [EnvironmentBreakdown!]!
    lastMonitoringCheckAt: String
    telemetryReadingsCount: Int!
  }

  input ResourceFilterInput {
    status: ResourceStatus
    type: ResourceType
    environment: Environment
    search: String
  }

  input PaginationInput {
    limit: Int
    offset: Int
  }

  input ResourceSortInput {
    field: ResourceSortField
    order: SortOrder
  }

  type PaginatedResources {
    items: [Resource!]!
    totalCount: Int!
    limit: Int!
    offset: Int!
    page: Int!
    pageSize: Int!
    totalPages: Int!
    hasNextPage: Boolean!
    hasPreviousPage: Boolean!
  }

  input CreateResourceInput {
    name: String!
    type: ResourceType!
    status: ResourceStatus
    environment: Environment!
    region: String!
    provider: String
    ipAddress: String
    cpuUsage: Float
    memoryUsage: Float
    uptimePercent: Float
    description: String
  }

  type Query {
    me: User!
    users: [User!]!
    resources(
      filter: ResourceFilterInput
      pagination: PaginationInput
      sort: ResourceSortInput
    ): PaginatedResources!
    resource(id: ID!): Resource
    dashboardStats: DashboardStats!
    recentActivity(limit: Int): [ActivityEvent!]!
    telemetryHistory(resourceId: ID!, limit: Int): [TelemetryReading!]!
    latestTelemetry(resourceId: ID!): TelemetryReading
  }

  type Mutation {
    register(input: RegisterInput!): AuthPayload!
    login(email: String!, password: String!): AuthPayload!
    updateUserRole(id: ID!, role: Role!): User!
    setUserActive(id: ID!, isActive: Boolean!): User!
    createResource(input: CreateResourceInput!): Resource!
    updateResourceStatus(
      id: ID!
      status: ResourceStatus!
      message: String
    ): Resource!
  }
`;

