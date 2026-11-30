"use client";

import Link from "next/link";
import {
  TrendingUp,
  Users,
  AlertCircle,
  ArrowRight,
  Activity,
  FileBarChart
} from "lucide-react";
import type { PlatformItem } from "@/lib/api";
import { useApiResource } from "@/lib/useApiResource";

interface AdminStats {
  totalUsers?: number;
  totalBusinesses?: number;
  activeEvents?: number;
  totalTickets?: number;
  [key: string]: unknown;
}

interface AdminHealth {
  status?: string;
  uptime?: number;
  timestamp?: string;
  [key: string]: unknown;
}

function displayValue(value: unknown, loading: boolean): string {
  if (loading) return "…";
  if (typeof value === "number") return value.toLocaleString();
  if (typeof value === "string" && value.trim()) return value;
  return "0";
}

function label(item: PlatformItem, keys: string[], fallback: string): string {
  for (const key of keys) {
    const value = item[key];
    if (typeof value === "string" && value.trim()) return value;
  }
  return fallback;
}

export default function AdminOverview() {
  const statsResource = useApiResource<AdminStats>("/admin/dashboard/stats");
  const approvalsResource = useApiResource<PlatformItem[]>("/admin/approvals/pending");
  const healthResource = useApiResource<AdminHealth>("/admin/health");

  const stats = [
    {
      label: "Platform Revenue",
      value: displayValue(statsResource.data?.totalTickets, statsResource.loading),
      icon: <TrendingUp className="w-3.5 h-3.5 text-orange-600 shrink-0" />,
      sub: "Paid tickets issued"
    },
    {
      label: "Active Exhibitors",
      value: displayValue(statsResource.data?.totalBusinesses, statsResource.loading),
      icon: <Users className="w-3.5 h-3.5 text-orange-600 shrink-0" />,
      sub: "Business accounts"
    },
    {
      label: "Event Approvals",
      value: displayValue(statsResource.data?.activeEvents, statsResource.loading),
      icon: <FileBarChart className="w-3.5 h-3.5 text-orange-600 shrink-0" />,
      sub: "Published events"
    },
    {
      label: "Global Traffic",
      value: displayValue(statsResource.data?.totalUsers, statsResource.loading),
      icon: <Activity className="w-3.5 h-3.5 text-orange-600 shrink-0" />,
      sub: "Registered visitors"
    }
  ];

  const pendingApprovals = (approvalsResource.data ?? []).slice(0, 4);
  const health = healthResource.data;
  const healthStatus = health?.status || (healthResource.loading ? "checking" : "unavailable");
  const healthDetail = typeof health?.uptime === "number"
    ? `${Math.floor(health.uptime / 60)} min uptime`
    : health?.timestamp
      ? new Date(health.timestamp).toLocaleTimeString()
      : "Live API telemetry";

  return (
    <div className="space-y-4 sm:space-y-5 max-w-7xl mx-auto">
      <div>
        <h1 className="text-sm sm:text-base lg:text-lg font-extrabold text-slate-900 tracking-tight uppercase">
          Command Center
        </h1>
        <p className="text-[11px] sm:text-xs text-slate-500 font-medium">
          Platform performance monitoring and event oversight.
        </p>
      </div>

      <div>
        <div className="flex lg:grid lg:grid-cols-4 gap-2.5 sm:gap-4 overflow-x-auto no-scrollbar snap-x snap-mandatory -mx-4 px-4 sm:mx-0 sm:px-0 pb-1">
          {stats.map((stat, i) => (
            <div
              key={stat.label}
              className="w-[46%] min-w-[150px] sm:w-[180px] lg:w-auto shrink-0 snap-start bg-white p-3 sm:p-4 rounded-2xl border border-slate-200/80 shadow-2xs flex flex-col justify-between"
            >
              <div className="flex items-center justify-between gap-1.5 mb-1">
                <span className="text-[11px] sm:text-xs font-bold text-slate-500 truncate">
                  {stat.label}
                </span>
                {stat.icon}
              </div>
              <div className="text-base sm:text-lg lg:text-xl font-extrabold text-slate-900 leading-tight">
                {stat.value}
              </div>
              <div className="text-[10px] sm:text-[11px] text-slate-400 font-medium mt-0.5 truncate">
                {stat.sub}
              </div>
            </div>
          ))}
        </div>
        <div className="flex items-center justify-center gap-1.5 mt-2 lg:hidden">
          <span className="w-4 h-1 rounded-full bg-orange-600" />
          <span className="w-1.5 h-1 rounded-full bg-slate-300" />
          <span className="w-1.5 h-1 rounded-full bg-slate-300" />
          <span className="w-1.5 h-1 rounded-full bg-slate-300" />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-5">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden flex flex-col">
          <div className="px-3.5 py-3 sm:px-5 sm:py-3.5 border-b border-slate-100 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-1 h-3.5 rounded-full bg-orange-600" />
              <h3 className="text-xs sm:text-sm font-bold text-slate-900 uppercase tracking-tight">
                Pending Event Submissions
              </h3>
            </div>
            <Link
              href="/dashboard/admin/approvals"
              className="text-orange-600 text-[11px] font-bold hover:underline inline-flex items-center gap-1 shrink-0"
            >
              <span>Review All</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          {approvalsResource.error ? (
            <div className="flex-1 px-3.5 py-8 sm:px-5 text-center">
              <AlertCircle className="w-7 h-7 text-red-300 mx-auto mb-2" />
              <p className="text-xs font-bold text-slate-900">Unable to load approvals</p>
              <p className="text-[11px] text-slate-500 mt-0.5">{approvalsResource.error}</p>
            </div>
          ) : pendingApprovals.length ? (
            <div className="divide-y divide-slate-100">
              {pendingApprovals.map((item) => (
                <Link
                  key={item.id}
                  href="/dashboard/admin/approvals"
                  className="px-3.5 py-3 sm:px-5 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 truncate">
                      {label(item, ["title", "name", "eventName"], "Untitled submission")}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {label(item, ["host", "businessName", "ownerId"], "Unknown host")}
                    </p>
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wide text-amber-600 whitespace-nowrap shrink-0">
                    Pending
                  </span>
                </Link>
              ))}
            </div>
          ) : (
            <div className="flex-1 px-3.5 py-8 sm:px-5 text-center">
              <AlertCircle className="w-7 h-7 text-slate-300 mx-auto mb-2" />
              <p className="text-xs font-bold text-slate-900">No pending submissions</p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Event submissions will appear here once received.
              </p>
            </div>
          )}
        </div>

        <div className="bg-orange-600 rounded-2xl p-4 sm:p-5 text-white relative overflow-hidden shadow-md">
          <div className="relative z-10 flex flex-col h-full">
            <h3 className="text-orange-100 text-[11px] font-bold uppercase tracking-wider mb-2">
              Server & System Health
            </h3>

            <div className="flex-1 flex flex-col items-center justify-center py-8 text-center">
              <Activity className="w-7 h-7 text-orange-200 mx-auto mb-2" />
              <p className="text-xs font-bold text-white uppercase tracking-wide">{healthStatus}</p>
              <p className="text-[11px] text-orange-100 mt-0.5">{healthDetail}</p>
              {healthResource.error && (
                <p className="text-[11px] text-orange-100 mt-1">{healthResource.error}</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
