import {
  Activity,
  LayoutDashboard,
  LogOut,
  Radio,
  Server,
  Shield,
  Users,
  X,
} from "lucide-react";
import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext";

interface AppSidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const BASE_NAV_ITEMS = [
  { label: "Overview", to: "/", icon: LayoutDashboard, end: true },
  { label: "Resources", to: "/resources", icon: Server, end: false },
  { label: "Activity", to: "/activity", icon: Activity, end: false },
];

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    onNavigate?.();
    navigate("/login", { replace: true });
  };

  return (
    <div className="flex h-full flex-col bg-slate-950 text-slate-300">
      <div className="flex h-15 items-center gap-2.5 border-b border-slate-800/80 px-5">
        <div className="flex h-8 w-8 items-center justify-center rounded-md bg-blue-600 text-white">
          <Radio className="h-4.5 w-4.5" aria-hidden="true" />
        </div>
        <div>
          <span className="block text-sm font-semibold tracking-tight text-white">
            InfraPulse
          </span>
          <span className="block text-[11px] text-slate-400">
            Infrastructure Control
          </span>
        </div>
      </div>

      <nav aria-label="Primary navigation" className="flex-1 space-y-1 px-3 py-4">
        <p className="px-2.5 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          Monitoring
        </p>
        {BASE_NAV_ITEMS.map(({ label, to, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-colors ${
                isActive
                  ? "bg-blue-600/15 text-white ring-1 ring-inset ring-blue-500/30"
                  : "text-slate-400 hover:bg-slate-900 hover:text-slate-100"
              }`
            }
          >
            {({ isActive }) => (
              <>
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive ? "text-blue-400" : "text-slate-500"
                  }`}
                  aria-hidden="true"
                />
                <span>{label}</span>
              </>
            )}
          </NavLink>
        ))}

        {isAdmin && (
          <div className="pt-4">
            <p className="px-2.5 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Administration
            </p>
            <NavLink
              to="/users"
              onClick={onNavigate}
              className={({ isActive }) =>
                `flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-blue-600/15 text-white ring-1 ring-inset ring-blue-500/30"
                    : "text-slate-400 hover:bg-slate-900 hover:text-slate-100"
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Users
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? "text-blue-400" : "text-slate-500"
                    }`}
                    aria-hidden="true"
                  />
                  <span>Users</span>
                </>
              )}
            </NavLink>
          </div>
        )}
      </nav>

      {user && (
        <div className="border-t border-slate-800/80 p-3.5">
          <div className="rounded-md bg-slate-900/90 p-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-xs font-medium text-white">
                {user.name}
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                  user.role === "ADMIN"
                    ? "bg-blue-600/20 text-blue-300 ring-1 ring-inset ring-blue-500/30"
                    : "bg-slate-800 text-slate-300"
                }`}
              >
                <Shield className="h-2.5 w-2.5" aria-hidden="true" />
                {user.role}
              </span>
            </div>
            <p className="mt-0.5 truncate font-mono text-[11px] text-slate-400">
              {user.email}
            </p>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-700 hover:text-white cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function AppSidebar({ mobileOpen, onCloseMobile }: AppSidebarProps) {
  return (
    <>
      <aside className="hidden w-60 shrink-0 border-r border-slate-800 lg:block">
        <div className="sticky top-0 h-screen">
          <SidebarContent />
        </div>
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-50 flex w-64 max-w-[80vw] flex-col">
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="absolute top-3.5 right-3 z-10 rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
            >
              <X className="h-4.5 w-4.5" />
            </button>
            <SidebarContent onNavigate={onCloseMobile} />
          </div>
        </div>
      )}
    </>
  );
}
