import { useState } from "react";
import { Outlet, useLocation, useParams } from "react-router-dom";
import { AppHeader, type BreadcrumbItem } from "./AppHeader";
import { AppSidebar } from "./AppSidebar";

function resolveHeaderMeta(pathname: string, id?: string): {
  title: string;
  breadcrumbs: BreadcrumbItem[];
} {
  if (pathname === "/") {
    return {
      title: "Infrastructure Overview",
      breadcrumbs: [{ label: "InfraPulse" }, { label: "Overview" }],
    };
  }

  if (pathname === "/resources") {
    return {
      title: "Resources",
      breadcrumbs: [
        { label: "InfraPulse", to: "/" },
        { label: "Resources" },
      ],
    };
  }

  if (pathname.startsWith("/resources/") && id) {
    return {
      title: "Resource Details",
      breadcrumbs: [
        { label: "InfraPulse", to: "/" },
        { label: "Resources", to: "/resources" },
        { label: id },
      ],
    };
  }

  if (pathname === "/activity") {
    return {
      title: "Infrastructure Activity",
      breadcrumbs: [
        { label: "InfraPulse", to: "/" },
        { label: "Activity" },
      ],
    };
  }

  if (pathname === "/users") {
    return {
      title: "User Management",
      breadcrumbs: [
        { label: "InfraPulse", to: "/" },
        { label: "Users" },
      ],
    };
  }

  return {
    title: "InfraPulse",
    breadcrumbs: [{ label: "InfraPulse", to: "/" }],
  };
}

export function AppLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { pathname } = useLocation();
  const { id } = useParams();
  const { title, breadcrumbs } = resolveHeaderMeta(pathname, id);

  return (
    <div className="flex min-h-screen bg-slate-50">
      <AppSidebar
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <AppHeader
          title={title}
          breadcrumbs={breadcrumbs}
          onOpenMobileNav={() => setMobileOpen(true)}
        />

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

