"use client";

import React, { useState } from "react";
import {
  Users,
  MousePointerClick,
  ShoppingBag,
  TrendingUp,
  ChevronDown,
} from "lucide-react";
import { useApiResource } from "@/lib/useApiResource";
import ResourceState, { currency, recordText } from "../_components/resource-state";

interface BusinessEventItem {
  id: string;
  title: string;
}

interface BusinessEventsResponse {
  events: BusinessEventItem[];
}

interface AnalyticsStat {
  label: string;
  val?: string;
  value?: string;
  trend?: string;
  isUp?: boolean;
}

interface SalesAnalytics {
  stats?: AnalyticsStat[];
}

interface AttendanceAnalytics {
  mainStats?: AnalyticsStat[];
  insight?: string;
}

export default function BusinessAnalyticsPage() {
  const [timeframe, setTimeframe] = useState("30d");
  const [showInsights, setShowInsights] = useState(false);

  const eventsResource = useApiResource<BusinessEventsResponse>("/dashboard/business/events");
  const productsResource = useApiResource<Record<string, unknown>[]>("/dashboard/business/products");
  const firstEventId = eventsResource.data?.events?.[0]?.id ?? "";
  const salesResource = useApiResource<SalesAnalytics>(
    firstEventId ? `/dashboard/business/analytics/sales?eventId=${encodeURIComponent(firstEventId)}` : null,
  );
  const attendanceResource = useApiResource<AttendanceAnalytics>(
    firstEventId ? `/dashboard/business/analytics/attendance?eventId=${encodeURIComponent(firstEventId)}` : null,
  );

  const salesStats = salesResource.data?.stats ?? [];
  const visitorStat = (attendanceResource.data?.mainStats ?? []).find((item) => item.label.toLowerCase().includes("visitor"));
  const statValue = (label: string) => {
    const stat = salesStats.find((item) => item.label === label);
    return recordText(stat, ["val", "value"], "0");
  };

  const products = productsResource.data ?? [];
  const topProducts = products.slice(0, 5).map((product) => ({
    name: recordText(product, ["name", "title"], "Unnamed product"),
    views: recordText(product, ["views", "viewCount"], "—"),
    clicks: recordText(product, ["clicks", "clickCount"], "—"),
    conversion: recordText(product, ["conversion", "conversionRate"], "—"),
    revenue: currency(product.price ?? (product as { price?: unknown }).price),
  }));

  const stats = [
    {
      label: "Booth Visitors",
      value: recordText(visitorStat, ["val", "value"], "0"),
      sub: "Unique booth visitors",
      icon: Users,
      color: "text-blue-600",
    },
    {
      label: "Tickets Sold",
      value: statValue("Tickets Sold"),
      sub: "Completed ticket sales",
      icon: ShoppingBag,
      color: "text-emerald-600",
    },
    {
      label: "Conversion Rate",
      value: statValue("Conversion Rate"),
      sub: "Visitors to orders",
      icon: MousePointerClick,
      color: "text-orange-600",
    },
    {
      label: "Avg. Order Value",
      value: statValue("Avg. Order Value"),
      sub: "Per completed order",
      icon: TrendingUp,
      color: "text-purple-600",
    },
  ];

  const error = eventsResource.error || salesResource.error || attendanceResource.error || productsResource.error;
  const loading = eventsResource.loading || salesResource.loading || attendanceResource.loading || productsResource.loading;

  return (
    <div className="space-y-5 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-slate-200/80">
        <div>
          <h1 className="text-sm sm:text-base lg:text-lg font-extrabold text-slate-900 tracking-tight uppercase">
            Booth &amp; MCOM Conversion Analytics
          </h1>
          <p className="text-[11px] sm:text-xs text-slate-500 font-medium mt-0.5">
            Visitor footfall, MCOM Mall &quot;Buy Now&quot; click-through rates, and live stream engagement.
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          {["7d", "30d", "90d"].map((t) => (
            <button
              key={t}
              onClick={() => setTimeframe(t)}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-bold uppercase tracking-wider transition-all whitespace-nowrap shrink-0 ${
                timeframe === t
                  ? "bg-orange-600 text-white"
                  : "bg-white border border-slate-200 text-slate-600"
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="bg-white rounded-xl border border-red-100 px-4 py-3 text-xs font-medium text-red-600">
          {error}
        </div>
      )}

      <div>
        <div className="flex lg:grid lg:grid-cols-4 gap-2.5 sm:gap-4 overflow-x-auto no-scrollbar snap-x snap-mandatory -mx-4 px-4 sm:mx-0 sm:px-0 pb-1">
          {stats.map((stat, i) => (
            <div
              key={i}
              className="w-[42%] min-w-[144px] sm:w-[190px] lg:w-auto shrink-0 snap-start bg-white p-3.5 sm:p-4 rounded-xl border border-slate-200/80 shadow-sm"
            >
              <div className="flex items-center justify-between gap-1.5 mb-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 truncate">
                  {stat.label}
                </span>
                <stat.icon className={`w-3.5 h-3.5 shrink-0 ${stat.color}`} />
              </div>
              <p className="text-base sm:text-xl font-extrabold text-slate-900 tracking-tight">
                {loading ? "..." : stat.value}
              </p>
              <p className="text-[10px] text-slate-500 font-medium mt-0.5 truncate">{stat.sub}</p>
            </div>
          ))}
        </div>
        <div className="flex items-center justify-center gap-1.5 mt-1.5 lg:hidden">
          <span className="w-4 h-1 rounded-full bg-orange-600" />
          <span className="w-1.5 h-1 rounded-full bg-slate-300" />
          <span className="w-1.5 h-1 rounded-full bg-slate-300" />
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm divide-y divide-slate-100">
        <div className="p-3.5 sm:p-4 flex items-center justify-between gap-2">
          <h2 className="text-xs sm:text-sm font-bold text-slate-900 uppercase tracking-wider">
            MCOM Mall Products
          </h2>
          <span className="text-[11px] font-bold text-slate-400 whitespace-nowrap shrink-0">
            {products.length} listed
          </span>
        </div>

        <ResourceState
          loading={productsResource.loading}
          error={productsResource.error}
          empty={topProducts.length === 0}
          emptyText="No products listed"
        >
          {topProducts.map((prod, idx) => (
            <div key={idx} className="p-3.5 sm:p-4 hover:bg-slate-50/70 transition-colors space-y-1">
              <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider">
                <span className="text-orange-600 whitespace-nowrap shrink-0">Rank #{idx + 1}</span>
                <span className="text-emerald-600 whitespace-nowrap shrink-0">{prod.revenue}</span>
              </div>
              <p className="text-xs sm:text-sm font-bold text-slate-900 truncate">{prod.name}</p>
              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span>Views: <strong className="text-slate-700">{prod.views}</strong></span>
                <span>Clicks: <strong className="text-slate-700">{prod.clicks}</strong></span>
                <span>Conv: <strong className="text-slate-700">{prod.conversion}</strong></span>
              </div>
            </div>
          ))}
        </ResourceState>
      </div>

      <div className="bg-slate-900 text-white rounded-xl overflow-hidden border border-slate-800">
        <button
          onClick={() => setShowInsights(!showInsights)}
          className="w-full p-3.5 sm:p-4 flex items-center justify-between text-left"
        >
          <div>
            <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wider">
              CHS AI Conversion Recommendations
            </h3>
            <p className="text-[11px] text-slate-400">
              Actionable tips from your booth traffic and live stream watch time.
            </p>
          </div>
          <ChevronDown
            className={`w-4 h-4 text-slate-400 transition-transform shrink-0 ${
              showInsights ? "rotate-180" : ""
            }`}
          />
        </button>
        {showInsights && (
          <div className="px-3.5 pb-4 sm:px-4 pt-2 border-t border-slate-800 text-xs text-slate-300 space-y-1.5">
            <p>
              {attendanceResource.data?.insight || "No recommendations available for this event yet."}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
