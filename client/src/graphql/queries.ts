import { gql } from "@apollo/client";
import { ACTIVITY_EVENT_FIELDS, RESOURCE_SUMMARY_FIELDS } from "./fragments";

export const GET_ME = gql`
  query GetMe {
    me {
      id
      name
      email
      role
      isActive
      createdAt
      updatedAt
    }
  }
`;

export const GET_USERS = gql`
  query GetUsers {
    users {
      id
      name
      email
      role
      isActive
      createdAt
      updatedAt
    }
  }
`;

export const GET_DASHBOARD_STATS = gql`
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
      lastMonitoringCheckAt
      telemetryReadingsCount
    }
  }
`;

export const GET_RESOURCES = gql`
  ${RESOURCE_SUMMARY_FIELDS}
  query GetResources(
    $filter: ResourceFilterInput
    $pagination: PaginationInput
    $sort: ResourceSortInput
  ) {
    resources(filter: $filter, pagination: $pagination, sort: $sort) {
      items {
        ...ResourceSummaryFields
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

export const GET_RESOURCE = gql`
  ${RESOURCE_SUMMARY_FIELDS}
  ${ACTIVITY_EVENT_FIELDS}
  query GetResource($id: ID!) {
    resource(id: $id) {
      ...ResourceSummaryFields
      ipAddress
      cpuUsage
      memoryUsage
      description
      createdAt
      updatedAt
      activities(limit: 25) {
        ...ActivityEventFields
      }
    }
  }
`;

export const GET_RECENT_ACTIVITY = gql`
  ${ACTIVITY_EVENT_FIELDS}
  query GetRecentActivity($limit: Int) {
    recentActivity(limit: $limit) {
      ...ActivityEventFields
      resource {
        id
        name
        type
        status
        environment
        region
      }
    }
  }
`;

export const GET_TELEMETRY_HISTORY = gql`
  query GetTelemetryHistory($resourceId: ID!, $limit: Int) {
    telemetryHistory(resourceId: $resourceId, limit: $limit) {
      id
      resourceId
      cpuUsage
      memoryUsage
      recordedAt
    }
  }
`;

export const GET_LATEST_TELEMETRY = gql`
  query GetLatestTelemetry($resourceId: ID!) {
    latestTelemetry(resourceId: $resourceId) {
      id
      resourceId
      cpuUsage
      memoryUsage
      recordedAt
    }
  }
`;

