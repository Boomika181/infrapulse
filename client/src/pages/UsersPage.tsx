import { useMutation, useQuery } from "@apollo/client";
import { AlertTriangle, ShieldCheck, UserCheck, UserX } from "lucide-react";
import { useState } from "react";
import { useAuth } from "../auth/AuthContext";
import { EmptyState } from "../components/ui/EmptyState";
import { ErrorState } from "../components/ui/ErrorState";
import { LoadingState } from "../components/ui/LoadingState";
import { SET_USER_ACTIVE, UPDATE_USER_ROLE } from "../graphql/mutations";
import { GET_USERS } from "../graphql/queries";
import type {
  GetUsersData,
  Role,
  SetUserActiveData,
  SetUserActiveVariables,
  UpdateUserRoleData,
  UpdateUserRoleVariables,
} from "../graphql/types";
import { formatTimestamp } from "../utils/formatters";

export function UsersPage() {
  const { user: currentUser } = useAuth();
  const [actionError, setActionError] = useState<string | null>(null);

  const { data, loading, error, refetch } = useQuery<GetUsersData>(GET_USERS);

  const [updateUserRole, { loading: updatingRole }] = useMutation<
    UpdateUserRoleData,
    UpdateUserRoleVariables
  >(UPDATE_USER_ROLE);

  const [setUserActive, { loading: updatingActive }] = useMutation<
    SetUserActiveData,
    SetUserActiveVariables
  >(SET_USER_ACTIVE);

  const users = data?.users ?? [];
  const busy = updatingRole || updatingActive;

  const handleRoleChange = async (id: string, role: Role) => {
    setActionError(null);
    try {
      await updateUserRole({ variables: { id, role } });
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Failed to update user role."
      );
    }
  };

  const handleToggleActive = async (id: string, nextActive: boolean) => {
    setActionError(null);
    try {
      await setUserActive({ variables: { id, isActive: nextActive } });
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Failed to update account status."
      );
    }
  };

  if (loading && !data) {
    return <LoadingState variant="table" rows={5} label="Loading users..." />;
  }

  if (error && !data) {
    return (
      <ErrorState
        title="Failed to load users"
        message={error.message}
        onRetry={() => void refetch()}
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-2xs">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4.5 w-4.5 text-blue-600" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-slate-900">
            Access Control &amp; User Accounts
          </h2>
        </div>
        <p className="mt-1 text-xs text-slate-500">
          Manage administrator and viewer permissions. The last active administrator cannot be demoted or deactivated.
        </p>
      </div>

      {actionError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <span>{actionError}</span>
        </div>
      )}

      {users.length === 0 ? (
        <EmptyState
          title="No user accounts found"
          description="Registered accounts will appear here."
        />
      ) : (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-2xs">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th scope="col" className="px-4 py-3">
                    User
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Role
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Status
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Created
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {users.map((u) => {
                  const isSelf = currentUser?.id === u.id;
                  return (
                    <tr key={u.id}>
                      <td className="px-4 py-3.5">
                        <div className="font-medium text-slate-900">
                          {u.name}{" "}
                          {isSelf && (
                            <span className="ml-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                              You
                            </span>
                          )}
                        </div>
                        <div className="font-mono text-xs text-slate-500">
                          {u.email}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <select
                          aria-label={`Role for ${u.email}`}
                          disabled={busy}
                          value={u.role}
                          onChange={(e) =>
                            void handleRoleChange(u.id, e.target.value as Role)
                          }
                          className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none disabled:opacity-50"
                        >
                          <option value="ADMIN">ADMIN</option>
                          <option value="VIEWER">VIEWER</option>
                        </select>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            u.isActive
                              ? "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20"
                              : "bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-500/20"
                          }`}
                        >
                          {u.isActive ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-slate-500">
                        {formatTimestamp(u.createdAt)}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void handleToggleActive(u.id, !u.isActive)
                          }
                          className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors disabled:opacity-50 cursor-pointer ${
                            u.isActive
                              ? "border-rose-200 bg-white text-rose-700 hover:bg-rose-50"
                              : "border-emerald-200 bg-white text-emerald-700 hover:bg-emerald-50"
                          }`}
                        >
                          {u.isActive ? (
                            <>
                              <UserX className="h-3.5 w-3.5" aria-hidden="true" />
                              Deactivate
                            </>
                          ) : (
                            <>
                              <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                              Activate
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

