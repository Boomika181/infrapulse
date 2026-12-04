import { ChevronRight } from "lucide-react";
import { useNavigate } from "react-router-dom";
import type { ResourceSummary } from "../../graphql/types";
import { ENVIRONMENT_LABELS, TYPE_LABELS } from "../../utils/formatters";
import { StatusBadge } from "../ui/StatusBadge";

interface ResourceTableProps {
  resources: ResourceSummary[];
}

export function ResourceTable({ resources }: ResourceTableProps) {
  const navigate = useNavigate();

  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-2xs">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
          <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <tr>
              <th scope="col" className="px-4 py-3">
                Resource
              </th>
              <th scope="col" className="px-4 py-3">
                Type
              </th>
              <th scope="col" className="px-4 py-3">
                Status
              </th>
              <th scope="col" className="px-4 py-3">
                Environment
              </th>
              <th scope="col" className="px-4 py-3">
                Region
              </th>
              <th scope="col" className="px-4 py-3">
                Provider
              </th>
              <th scope="col" className="w-10 px-3 py-3">
                <span className="sr-only">Inspect</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {resources.map((resource) => (
              <tr
                key={resource.id}
                tabIndex={0}
                role="link"
                aria-label={`View details for ${resource.name}`}
                onClick={() => navigate(`/resources/${resource.id}`)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    navigate(`/resources/${resource.id}`);
                  }
                }}
                className="group cursor-pointer transition-colors hover:bg-blue-50/40 focus:bg-blue-50/50 focus:outline-none"
              >
                <td className="px-4 py-3.5">
                  <div className="font-mono text-sm font-medium text-slate-900 group-hover:text-blue-700">
                    {resource.name}
                  </div>
                </td>
                <td className="px-4 py-3.5 text-slate-600">
                  {TYPE_LABELS[resource.type]}
                </td>
                <td className="px-4 py-3.5">
                  <StatusBadge status={resource.status} size="sm" />
                </td>
                <td className="px-4 py-3.5">
                  <span className="inline-flex rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-700">
                    {ENVIRONMENT_LABELS[resource.environment]}
                  </span>
                </td>
                <td className="px-4 py-3.5 font-mono text-xs text-slate-600">
                  {resource.region}
                </td>
                <td className="px-4 py-3.5 text-slate-600">{resource.provider}</td>
                <td className="px-3 py-3.5 text-right text-slate-400 group-hover:text-blue-600">
                  <ChevronRight className="inline h-4 w-4" aria-hidden="true" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

