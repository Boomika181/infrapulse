import { gql } from "@apollo/client";

export const RESOURCE_SUMMARY_FIELDS = gql`
  fragment ResourceSummaryFields on Resource {
    id
    name
    type
    status
    environment
    region
    provider
    uptimePercent
    lastCheckedAt
  }
`;

export const ACTIVITY_EVENT_FIELDS = gql`
  fragment ActivityEventFields on ActivityEvent {
    id
    resourceId
    action
    previousStatus
    newStatus
    message
    actor
    createdAt
  }
`;

