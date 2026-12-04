import { ChevronRight, Menu } from "lucide-react";
import { Link } from "react-router-dom";

export interface BreadcrumbItem {
  label: string;
  to?: string;
}

interface AppHeaderProps {
  title: string;
  breadcrumbs: BreadcrumbItem[];
  onOpenMobileNav: () => void;
}

export function AppHeader({
  title,
  breadcrumbs,
  onOpenMobileNav,
}: AppHeaderProps) {
  return (
    <header className="sticky top-0 z-20 flex h-15 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-xs sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileNav}
          aria-label="Open navigation menu"
          className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900 lg:hidden cursor-pointer"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="min-w-0">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-xs text-slate-500">
            {breadcrumbs.map((crumb, index) => (
              <span key={`${crumb.label}-${index}`} className="flex items-center gap-1 min-w-0">
                {index > 0 && (
                  <ChevronRight className="h-3 w-3 shrink-0 text-slate-400" aria-hidden="true" />
                )}
                {crumb.to ? (
                  <Link
                    to={crumb.to}
                    className="truncate hover:text-blue-600 transition-colors"
                  >
                    {crumb.label}
                  </Link>
                ) : (
                  <span className="truncate font-medium text-slate-600">
                    {crumb.label}
                  </span>
                )}
              </span>
            ))}
          </nav>
          <h1 className="truncate text-base font-semibold tracking-tight text-slate-900">
            {title}
          </h1>
        </div>
      </div>

      <div className="hidden items-center gap-2 sm:flex">
        <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600">
          PostgreSQL + GraphQL
        </span>
      </div>
    </header>
  );
}

