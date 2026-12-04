import {
  ArrowRight,
  CheckCircle2,
  PlusCircle,
  RefreshCw,
  Settings,
} from "lucide-react";
import { Link } from "react-router-dom";
import type { ActivityAction, ActivityEvent } from "../../graphql/types";
import { ACTION_LABELS, formatTimestamp } from "../../utils/formatters";
import { StatusBadge } from "../ui/StatusBadge";

interface ActivityTimelineProps {
  events: ActivityEvent[];
  showResourceLink?: boolean;
}

const ACTION_META: Record<
  ActivityAction,
  { badge: string; icon: typeof PlusCircle }
> = {
  CREATED: {
    badge: "bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-600/20",
    icon: PlusCircle,
  },
  STATUS_CHANGED: {
    badge: "bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-600/20",
    icon: RefreshCw,
  },
  HEALTH_CHECK: {
    badge: "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20",
    icon: CheckCircle2,
  },
  CONFIG_UPDATED: {
    badge: "bg-slate-100 text-slate-700 ring-1 ring-inset ring-slate-600/15",
    icon: Settings,
  },
};

export function ActivityTimeline({
  events,
  showResourceLink = true,
}: ActivityTimelineProps) {
  return (
    <ul className="divide-y divide-slate-100">
      {events.map((event) => {
        const meta = ACTION_META[event.action];
        const Icon = meta.icon;

        return (
          <li key={event.id} className="py-3.5 first:pt-0 last:pb-0">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium ${meta.badge}`}
                  >
                    <Icon className="h-3 w-3" aria-hidden="true" />
                    {ACTION_LABELS[event.action]}
                  </span>

                  {showResourceLink && event.resource && (
                    <Link
                      to={`/resources/${event.resource.id}`}
                      className="font-mono text-xs font-semibold text-blue-700 hover:text-blue-900 hover:underline"
                    >
                      {event.resource.name}
                    </Link>
                  )}

                  <div className="flex items-center gap-1.5">
                    {event.previousStatus && (
                      <>
                        <StatusBadge status={event.previousStatus} size="sm" />
                        <ArrowRight
                          className="h-3 w-3 text-slate-400"
                          aria-hidden="true"
                        />
                      </>
                    )}
                    <StatusBadge status={event.newStatus} size="sm" />
                  </div>
                </div>

                <p className="text-sm text-slate-700">{event.message}</p>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                  <span>
                    Actor:{" "}
                    <span className="font-mono text-slate-600">{event.actor}</span>
                  </span>
                </div>
              </div>

              <time
                dateTime={event.createdAt}
                className="shrink-0 font-mono text-xs text-slate-500"
              >
                {formatTimestamp(event.createdAt)}
              </time>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

