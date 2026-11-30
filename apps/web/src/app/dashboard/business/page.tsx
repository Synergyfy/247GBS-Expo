"use client";

import Link from "next/link";
import {
  Eye,
  Users,
  ShoppingBag,
  TrendingUp,
  ArrowRight,
  ChevronRight,
  Radio,
  ExternalLink,
} from "lucide-react";
import type { PlatformItem } from "@/lib/api";
import { useApiResource } from "@/lib/useApiResource";
import { usePlatformResource } from "@/lib/usePlatformResource";
import ResourceState, { asRecord, recordText } from "./_components/resource-state";

interface BusinessEventItem {
  id: string;
  title: string;
  status: string;
  date: string;
  location: string;
  ticketsSold?: number;
  revenue?: string;
  type?: string;
}

interface BusinessEventsResponse {
  events: BusinessEventItem[];
  stats?: Record<string, unknown>;
}

interface AnalyticsStat {
  label: string;
  val?: string;
  value?: string;
}

interface AnalyticsResponse {
  stats?: AnalyticsStat[];
}

interface BusinessProfileResponse {
  user?: Record<string, unknown>;
  booth?: Record<string, unknown>;
}

export default function BusinessDashboardPage() {
  const eventsResource = useApiResource<BusinessEventsResponse>("/dashboard/business/events");
  const productsResource = useApiResource<Record<string, unknown>[]>("/dashboard/business/products");
  const profileResource = useApiResource<BusinessProfileResponse>("/dashboard/business/settings/profile");
  const templatesResource = usePlatformResource<PlatformItem>("ticket_template", {
    isPublic: true,
  });

  const firstEventId = eventsResource.data?.events?.[0]?.id ?? "";
  const salesResource = useApiResource<AnalyticsResponse>(
    firstEventId ? `/dashboard/business/analytics/sales?eventId=${encodeURIComponent(firstEventId)}` : null,
  );

  const events = eventsResource.data?.events ?? [];
  const products = productsResource.data ?? [];
  const booth = asRecord(profileResource.data?.booth);
  const templates = templatesResource.data ?? [];

  const hasLogo = Boolean(recordText(booth, ["logo", "logoUrl", "imageUrl"], ""));
  const hasBanner = Boolean(recordText(booth, ["banner", "bannerUrl", "coverImage"], ""));
  const hasProducts = products.length > 0;
  const hasTemplates = templates.length > 0;
  const readiness = [hasLogo, hasBanner, hasProducts, hasTemplates].filter(Boolean).length * 25;

  const statValue = (label: string) => {
    const stat = (salesResource.data?.stats ?? []).find((item) => item.label === label);
    return recordText(stat, ["val", "value"], "0");
  };

  const stats = [
    {
      label: "Revenue",
      val: statValue("Total Revenue"),
      sub: "Completed order revenue",
      icon: ShoppingBag,
      iconColor: "text-emerald-600",
    },
    {
      label: "Tickets Sold",
      val: statValue("Tickets Sold"),
      sub: "Across your events",
      icon: Users,
      iconColor: "text-blue-600",
    },
    {
      label: "Conversion Rate",
      val: statValue("Conversion Rate"),
      sub: "Visitors to orders",
      icon: Eye,
      iconColor: "text-orange-600",
    },
    {
      label: "Avg. Order Value",
      val: statValue("Avg. Order Value"),
      sub: "Per completed order",
      icon: TrendingUp,
      iconColor: "text-purple-600",
    },
  ];

  const upcomingSessions = events.slice(0, 4).map((event) => ({
    time: event.date,
    title: event.title,
    hall: event.location,
    status: event.status,
  }));

  const isLoading =
    eventsResource.loading || productsResource.loading || profileResource.loading || templatesResource.loading;
  const loadError =
    eventsResource.error || productsResource.error || profileResource.error || templatesResource.error || salesResource.error;

  return (
    <div className="max-w-7xl mx-auto space-y-4 sm:space-y-5">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-2.5">
        <div>
          <h1 className="text-sm sm:text-base lg:text-lg font-extrabold text-slate-900 tracking-tight uppercase">
            Exhibitor Overview
          </h1>
          <p className="text-[11px] sm:text-xs text-slate-500 font-medium">
            Monitor booth traffic, MCOM Mall product conversions, and live event sessions.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Link
            href="/dashboard/business/booth/preview"
            className="bg-white border border-slate-200/80 text-slate-700 px-3 py-1.5 rounded-xl text-[11px] font-bold hover:bg-slate-50 inline-flex items-center gap-1 shadow-2xs"
          >
            <span>Preview Booth</span>
            <ExternalLink className="w-3 h-3 text-slate-400" />
          </Link>
          <Link
            href="/dashboard/business/events"
            className="bg-orange-600 text-white px-3.5 py-1.5 rounded-xl text-[11px] font-bold hover:bg-orange-700 shadow-xs inline-flex items-center gap-1.5"
          >
            <Radio className="w-3 h-3 animate-pulse" />
            <span>Go Live Now</span>
          </Link>
        </div>
      </header>

      {loadError && (
        <div className="bg-white rounded-xl border border-red-100 px-4 py-3 text-xs font-medium text-red-600">
          {loadError}
        </div>
      )}

      <div>
        <div className="flex lg:grid lg:grid-cols-4 gap-2.5 sm:gap-4 overflow-x-auto no-scrollbar snap-x snap-mandatory -mx-4 px-4 sm:mx-0 sm:px-0 pb-1">
          {stats.map((stat, i) => {
            const IconComponent = stat.icon;
            return (
              <div
                key={i}
                className="w-[42%] min-w-[144px] sm:w-[190px] lg:w-auto shrink-0 snap-start bg-white p-3 sm:p-4 rounded-2xl border border-slate-200/80 shadow-2xs"
              >
                <div className="flex items-center justify-between gap-1.5 mb-1">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider truncate">
                    {stat.label}
                  </span>
                  <IconComponent className={`w-3.5 h-3.5 ${stat.iconColor} shrink-0`} />
                </div>
                <div className="text-base sm:text-lg lg:text-xl font-extrabold text-slate-900 leading-none">
                  {isLoading ? "..." : stat.val}
                </div>
                <p className="text-[10px] font-medium text-slate-400 mt-1 truncate">{stat.sub}</p>
              </div>
            );
          })}
        </div>
        <div className="flex items-center justify-center gap-1.5 mt-1.5 lg:hidden">
          <span className="w-3.5 h-1 rounded-full bg-orange-600" />
          <span className="w-1.5 h-1 rounded-full bg-slate-300" />
          <span className="w-1.5 h-1 rounded-full bg-slate-300" />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-5">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden flex flex-col justify-between">
          <div className="px-4 py-3 sm:px-5 sm:py-3.5 border-b border-slate-100 flex justify-between items-center">
            <h3 className="font-bold text-xs sm:text-sm text-slate-900 uppercase tracking-tight">
              Booth Readiness &amp; Profile
            </h3>
            <span className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider whitespace-nowrap shrink-0">
              {isLoading ? "..." : `${readiness}% Ready`}
            </span>
          </div>

          <div className="p-4 sm:p-5 space-y-3">
            <div className="w-full bg-slate-100 rounded-full h-1.5">
              <div className="bg-orange-600 h-1.5 rounded-full transition-all" style={{ width: `${readiness}%` }} />
            </div>

            <div className="divide-y divide-slate-100 text-xs">
              <div className="py-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`text-[10px] font-bold uppercase whitespace-nowrap shrink-0 ${hasLogo && hasBanner ? "text-emerald-600" : "text-slate-400"}`}>
                    {hasLogo && hasBanner ? "Done" : "Pending"}
                  </span>
                  <span className="text-slate-600 font-medium truncate">
                    Add Business Logo &amp; Banner
                  </span>
                </div>
                <Link
                  href="/dashboard/business/settings"
                  className="text-[11px] font-bold text-orange-600 hover:underline shrink-0"
                >
                  Manage
                </Link>
              </div>

              <div className="py-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`text-[10px] font-bold uppercase whitespace-nowrap shrink-0 ${hasProducts ? "text-emerald-600" : "text-slate-400"}`}>
                    {hasProducts ? "Done" : "Pending"}
                  </span>
                  <span className="text-slate-600 font-medium truncate">
                    Add Products to MCOM Mall
                  </span>
                </div>
                <Link
                  href="/dashboard/business/products"
                  className="text-[11px] font-bold text-orange-600 hover:underline shrink-0"
                >
                  Manage
                </Link>
              </div>

              <div className="py-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-slate-900 font-bold block">
                    Configure Event Ticket Templates &amp; Caps
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Select admin-approved VIP &amp; Standard ticket templates for your next event
                  </span>
                </div>
                <Link
                  href="/dashboard/business/events/tickets"
                  className="px-3 py-1.5 bg-slate-900 text-white rounded-lg text-[11px] font-bold hover:bg-orange-600 transition-colors shrink-0 inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <span>Configure</span>
                  <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-4 sm:p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3 pb-2.5 border-b border-slate-100">
              <h3 className="font-bold text-xs sm:text-sm text-slate-900 uppercase tracking-tight">
                Upcoming Live Sessions
              </h3>
              <Link
                href="/dashboard/business/events/configuration"
                className="text-[11px] font-bold text-orange-600 hover:underline"
              >
                Timetable
              </Link>
            </div>

            <ResourceState
              loading={eventsResource.loading}
              error={eventsResource.error}
              empty={upcomingSessions.length === 0}
              emptyText="No sessions scheduled"
            >
              <div className="divide-y divide-slate-100">
                {upcomingSessions.map((event) => (
                  <Link
                    key={event.time + event.title}
                    href="/dashboard/business/events/configuration"
                    className="py-2.5 flex items-center justify-between gap-2 group"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-xs text-slate-900 truncate group-hover:text-orange-600 transition-colors">
                        {event.title}
                      </div>
                      <div className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-500 mt-0.5">
                        <span>{event.time}</span>
                        <span className="text-slate-300">•</span>
                        <span>{event.hall}</span>
                        <span className="text-slate-300">•</span>
                        <span className="text-orange-600 font-bold uppercase whitespace-nowrap shrink-0">
                          {event.status}
                        </span>
                      </div>
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  </Link>
                ))}
              </div>
            </ResourceState>
          </div>

          <Link
            href="/dashboard/business/events/create"
            className="w-full mt-3 py-2 rounded-xl border border-slate-200 text-slate-700 font-bold text-xs hover:bg-slate-50 transition-colors text-center block"
          >
            + Create New Event
          </Link>
        </div>
      </div>
    </div>
  );
}
