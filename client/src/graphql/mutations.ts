import { gql } from "@apollo/client";
import { ACTIVITY_EVENT_FIELDS, RESOURCE_SUMMARY_FIELDS } from "./fragments";

export const REGISTER_USER = gql`
  mutation Register($input: RegisterInput!) {
    register(input: $input) {
      accessToken
      user {
        id
        name
        email
        role
        isActive
        createdAt
        updatedAt
      }
    }
  }
`;

export const LOGIN_USER = gql`
  mutation Login($email: String!, $password: String!) {
    login(email: $email, password: $password) {
      accessToken
      user {
        id
        name
        email
        role
        isActive
        createdAt
        updatedAt
      }
    }
  }
`;

export const UPDATE_USER_ROLE = gql`
  mutation UpdateUserRole($id: ID!, $role: Role!) {
    updateUserRole(id: $id, role: $role) {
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

export const SET_USER_ACTIVE = gql`
  mutation SetUserActive($id: ID!, $isActive: Boolean!) {
    setUserActive(id: $id, isActive: $isActive) {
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

export const UPDATE_RESOURCE_STATUS = gql`
  ${RESOURCE_SUMMARY_FIELDS}
  ${ACTIVITY_EVENT_FIELDS}
  mutation UpdateResourceStatus(
    $id: ID!
    $status: ResourceStatus!
    $message: String
  ) {
    updateResourceStatus(id: $id, status: $status, message: $message) {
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

