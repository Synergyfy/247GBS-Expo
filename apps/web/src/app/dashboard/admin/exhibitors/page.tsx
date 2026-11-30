"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Calendar, ArrowRight, ExternalLink, Search } from "lucide-react";
import { useApiResource } from "@/lib/useApiResource";

interface ApiBusinessUser {
  id: string;
  name?: string;
  email?: string;
  createdAt?: string;
  updatedAt?: string;
  booth?: Record<string, unknown> | null;
  [key: string]: unknown;
}

interface Exhibitor {
  id: string;
  name: string;
  owner: string;
  tier: string;
  status: string;
  eventsCount: number;
  joined: string;
}

function readText(source: Record<string, unknown>, keys: string[], fallback = ""): string {
  for (const key of keys) {
    const value = source[key];
    if (typeof value === "string" && value.trim()) return value;
    if (typeof value === "number") return String(value);
  }
  return fallback;
}

function readNumber(source: Record<string, unknown>, keys: string[], fallback = 0): number {
  for (const key of keys) {
    const value = source[key];
    if (typeof value === "number") return value;
    if (typeof value === "string" && value.trim()) {
      const parsed = Number(value);
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  return fallback;
}

function mapExhibitor(record: ApiBusinessUser): Exhibitor {
  const booth = record.booth && typeof record.booth === "object" ? record.booth : {};
  const rawDate = record.updatedAt || record.createdAt;
  const parsedDate = typeof rawDate === "string" ? new Date(rawDate) : null;
  const joined = parsedDate && !Number.isNaN(parsedDate.getTime())
    ? parsedDate.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
    : "—";

  return {
    id: record.id,
    name: readText(record, ["name", "businessName"], readText(record, ["email"], "Unnamed business")),
    owner: readText(booth, ["manager", "owner", "ownerName"], readText(record, ["name", "email"], "Business owner")),
    tier: readText(booth, ["tier", "plan"], "Standard"),
    status: readText(booth, ["status"], readText(record, ["status"], "Active")),
    eventsCount: readNumber(booth, ["eventsHeld", "events"], 0),
    joined
  };
}

export default function ExhibitorDirectoryPage() {
  const businessesResource = useApiResource<ApiBusinessUser[]>("/admin/businesses");
  const [searchTerm, setSearchTerm] = useState("");

  const exhibitors = useMemo(
    () => (businessesResource.data ?? []).map(mapExhibitor),
    [businessesResource.data],
  );

  const filtered = exhibitors.filter(
    (e) =>
      e.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      e.owner.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  return (
    <div className="max-w-7xl mx-auto space-y-4 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-sm sm:text-base lg:text-lg font-extrabold text-slate-900 tracking-tight uppercase">
            Active Exhibitor Booths
          </h1>
          <p className="text-[11px] sm:text-xs text-slate-500 font-medium">
            Exhibitor onboarding and KYB are verified centrally. To moderate submitted events, visit the Event Approval Queue.
          </p>
        </div>
        <Link
          href="/dashboard/admin/approvals"
          className="inline-flex items-center gap-1.5 bg-orange-600 text-white px-4 py-2.5 rounded-xl font-bold text-xs hover:bg-orange-700 transition-all shadow-sm w-fit shrink-0"
        >
          <Calendar className="w-3.5 h-3.5" />
          <span>Event Approval Queue</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Search exhibitor or manager..."
          className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200/80 rounded-xl text-xs sm:text-sm font-medium focus:outline-none focus:border-orange-500 shadow-2xs"
        />
      </div>

      {businessesResource.error && (
        <p className="text-xs font-bold text-red-600">{businessesResource.error}</p>
      )}

      <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-2xs overflow-hidden">
        <div className="divide-y divide-slate-100">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/60 transition-colors"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-extrabold text-slate-900 text-sm sm:text-base truncate">
                    {item.name}
                  </h3>
                  <span className="text-[11px] font-black uppercase tracking-wider text-emerald-600 whitespace-nowrap shrink-0">
                    {item.status}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-500 font-medium mt-0.5">
                  <span>Manager: {item.owner}</span>
                  <span>•</span>
                  <span>Synced {item.joined}</span>
                </div>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-3 pt-2 sm:pt-0 border-t border-slate-100 sm:border-0">
                <div className="flex items-center gap-2 text-xs">
                  <span
                    className={`font-black uppercase tracking-wider whitespace-nowrap shrink-0 ${
                      item.tier === "Yearly Pro" ? "text-orange-600" : "text-slate-600"
                    }`}
                  >
                    {item.tier}
                  </span>
                  <span className="text-slate-300">•</span>
                  <span className="font-bold text-slate-500">
                    {item.eventsCount} {item.eventsCount === 1 ? "Event" : "Events"}
                  </span>
                </div>

                <Link
                  href={`/dashboard/admin/businesses/${item.id}/booth`}
                  className="inline-flex items-center gap-1.5 bg-slate-900 text-white px-3.5 py-2 rounded-xl font-bold text-xs hover:bg-orange-600 transition-all shrink-0"
                >
                  <span>View Booth</span>
                  <ExternalLink className="w-3 h-3" />
                </Link>
              </div>
            </div>
          ))}
          {filtered.length === 0 && (
            <div className="py-12 text-center px-4">
              <Search className="w-7 h-7 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-bold text-slate-900">No exhibitors found</p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {businessesResource.loading
                  ? "Loading exhibitor records..."
                  : "Active exhibitor booths will appear here once onboarded."}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
