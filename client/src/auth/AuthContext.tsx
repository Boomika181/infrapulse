import { useApolloClient, useLazyQuery } from "@apollo/client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { GET_ME } from "../graphql/queries";
import type { AuthPayload, AuthUser, GetMeData } from "../graphql/types";
import {
  AUTH_EXPIRED_EVENT,
  clearAccessToken,
  getAccessToken,
  setAccessToken,
} from "./tokenStorage";

export interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  authNotice: string | null;
  clearAuthNotice: () => void;
  setSession: (payload: AuthPayload) => void;
  logout: (notice?: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

interface AuthProviderProps {
  children: ReactNode;
  initialUser?: AuthUser | null;
}

export function AuthProvider({ children, initialUser }: AuthProviderProps) {
  const apolloClient = useApolloClient();
  const [user, setUser] = useState<AuthUser | null>(initialUser ?? null);
  const [loading, setLoading] = useState<boolean>(
    initialUser === undefined ? Boolean(getAccessToken()) : false
  );
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [fetchMe] = useLazyQuery<GetMeData>(GET_ME, {
    fetchPolicy: "network-only",
  });

  const logout = useCallback(
    async (notice?: string) => {
      clearAccessToken();
      setUser(null);
      if (notice) {
        setAuthNotice(notice);
      }
      await apolloClient.clearStore();
    },
    [apolloClient]
  );

  const setSession = useCallback((payload: AuthPayload) => {
    setAccessToken(payload.accessToken);
    setUser(payload.user);
    setAuthNotice(null);
  }, []);

  // Rehydrate session on mount by verifying token against PostgreSQL `me` query
  useEffect(() => {
    if (initialUser !== undefined) {
      return;
    }

    const token = getAccessToken();
    if (!token) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    void fetchMe()
      .then((res) => {
        if (cancelled) return;
        if (res.data?.me) {
          setUser(res.data.me);
        } else {
          clearAccessToken();
          setUser(null);
          setAuthNotice(
            res.error?.message || "Your session has expired. Please sign in again."
          );
          void apolloClient.clearStore();
        }
      })
      .catch(() => {
        if (cancelled) return;
        clearAccessToken();
        setUser(null);
        setAuthNotice("Your session has expired. Please sign in again.");
        void apolloClient.clearStore();
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [apolloClient, fetchMe, initialUser]);

  // Listen for global UNAUTHENTICATED events triggered by Apollo errorLink
  useEffect(() => {
    const handleExpired = (event: Event) => {
      const custom = event as CustomEvent<{ message?: string }>;
      void logout(
        custom.detail?.message ?? "Your session expired. Please sign in again."
      );
    };

    window.addEventListener(AUTH_EXPIRED_EVENT, handleExpired);
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, handleExpired);
  }, [logout]);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        isAdmin: user?.role === "ADMIN",
        authNotice,
        clearAuthNotice: () => setAuthNotice(null),
        setSession,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider.");
  }
  return ctx;
}

