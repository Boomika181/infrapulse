import { ApolloClient, HttpLink, InMemoryCache, from } from "@apollo/client";
import { setContext } from "@apollo/client/link/context";
import { onError } from "@apollo/client/link/error";
import {
  clearAccessToken,
  getAccessToken,
  notifyAuthExpired,
} from "../auth/tokenStorage";

const GRAPHQL_URL =
  import.meta.env.VITE_GRAPHQL_URL?.trim() || "http://localhost:4000/graphql";

const PUBLIC_OPERATIONS = new Set(["Login", "Register"]);

export function createApolloCache() {
  return new InMemoryCache({
    typePolicies: {
      User: {
        keyFields: ["id"],
      },
      Resource: {
        keyFields: ["id"],
        fields: {
          activities: {
            merge(_existing, incoming) {
              return incoming;
            },
          },
        },
      },
      ActivityEvent: {
        keyFields: ["id"],
      },
      TelemetryReading: {
        keyFields: ["id"],
      },
      Query: {
        fields: {
          resources: {
            keyArgs: ["filter", "pagination", "sort"],
            merge(_existing, incoming) {
              return incoming;
            },
          },
          recentActivity: {
            keyArgs: ["limit"],
            merge(_existing, incoming) {
              return incoming;
            },
          },
        },
      },
    },
  });
}

const authLink = setContext((_operation, { headers }) => {
  const token = getAccessToken();
  return {
    headers: {
      ...headers,
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
  };
});

const errorLink = onError(({ graphQLErrors, operation }) => {
  if (!graphQLErrors || PUBLIC_OPERATIONS.has(operation.operationName)) {
    return;
  }

  const unauthError = graphQLErrors.find(
    (err) => err.extensions?.code === "UNAUTHENTICATED"
  );

  if (unauthError) {
    clearAccessToken();
    notifyAuthExpired(unauthError.message);
  }
});

const httpLink = new HttpLink({
  uri: GRAPHQL_URL,
});

export const apolloClient = new ApolloClient({
  link: from([errorLink, authLink, httpLink]),
  cache: createApolloCache(),
  defaultOptions: {
    watchQuery: {
      fetchPolicy: "cache-and-network",
      nextFetchPolicy: "cache-first",
      errorPolicy: "all",
    },
    query: {
      errorPolicy: "all",
    },
    mutate: {
      errorPolicy: "none",
    },
  },
});
