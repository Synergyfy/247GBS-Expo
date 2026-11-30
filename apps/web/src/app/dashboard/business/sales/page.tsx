"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
    TrendingUp,
    ShoppingBag,
    Ticket,
    Link2,
    ChevronDown,
} from "lucide-react";
import { useApiResource } from "@/lib/useApiResource";
import ResourceState, { recordText } from "../_components/resource-state";

interface BusinessEventItem {
    id: string;
    title: string;
}

interface BusinessEventsResponse {
    events: BusinessEventItem[];
}

interface SalesStats {
    channelRevenue?: number;
    directTraffic?: string;
    conversionRate?: string;
}

interface SalesChannel {
    id: string;
    name: string;
    status: string;
    sales: string;
    visitors: string;
}

export default function SalesAndPromotionsHubPage() {
    const [showAttributionInfo, setShowAttributionInfo] = useState(false);
    const eventsResource = useApiResource<BusinessEventsResponse>("/dashboard/business/events");
    const firstEventId = eventsResource.data?.events?.[0]?.id ?? "";
    const statsResource = useApiResource<SalesStats>(
        firstEventId ? `/dashboard/business/sales/stats?eventId=${encodeURIComponent(firstEventId)}` : null,
    );
    const channelsResource = useApiResource<SalesChannel[]>(
        firstEventId ? `/dashboard/business/sales/channels?eventId=${encodeURIComponent(firstEventId)}` : null,
    );
    const channels = channelsResource.data ?? [];

    return (
        <div className="space-y-5 pb-12">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-slate-200/80">
                <div>
                    <h1 className="text-sm sm:text-base lg:text-lg font-extrabold text-slate-900 tracking-tight uppercase">
                        Sales &amp; Referral Performance
                    </h1>
                    <p className="text-[11px] sm:text-xs text-slate-500 font-medium mt-0.5">
                        Track MCOM Mall product conversions, ticket referral links, and booth performance.
                    </p>
                </div>

                <Link
                    href="/dashboard/business/sales/links"
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-orange-600 text-white rounded-lg text-[11px] font-bold uppercase tracking-wider hover:bg-orange-700 transition-all shadow-sm whitespace-nowrap shrink-0"
                >
                    <Link2 className="w-3.5 h-3.5" /> Links
                </Link>
            </div>

            {(eventsResource.error || statsResource.error || channelsResource.error) && (
                <div className="bg-white rounded-xl border border-red-100 px-4 py-3 text-xs font-medium text-red-600">
                    {eventsResource.error || statsResource.error || channelsResource.error}
                </div>
            )}

            <div>
                <div className="flex lg:grid lg:grid-cols-4 gap-2.5 sm:gap-4 overflow-x-auto no-scrollbar snap-x snap-mandatory -mx-4 px-4 sm:mx-0 sm:px-0 pb-1">
                    {[
                        { label: "Channel Revenue", value: `£${statsResource.data?.channelRevenue?.toLocaleString() ?? 0}`, sub: "Picked-up orders", icon: TrendingUp, color: "text-emerald-600" },
                        { label: "Direct Traffic", value: recordText(statsResource.data ?? {}, ["directTraffic"], "0%"), sub: "Outside marketplace", icon: ShoppingBag, color: "text-orange-600" },
                        { label: "Conversion Rate", value: recordText(statsResource.data ?? {}, ["conversionRate"], "0%"), sub: "Visitors to orders", icon: Ticket, color: "text-blue-600" },
                        { label: "Active Channels", value: String(channels.length), sub: "Tracked sales channels", icon: Link2, color: "text-purple-600" },
                    ].map((stat, i) => (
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
                                {statsResource.loading ? "..." : stat.value}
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
                        Active Conversion Channels
                    </h2>
                    <span className="text-[11px] font-bold text-slate-400 whitespace-nowrap shrink-0">{channels.length} channels</span>
                </div>

                <ResourceState
                    loading={channelsResource.loading}
                    error={channelsResource.error}
                    empty={channels.length === 0}
                    emptyText="No conversion channels recorded"
                >
                    {channels.map((ch) => (
                        <div
                            key={ch.id}
                            className="p-3.5 sm:p-4 hover:bg-slate-50/70 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                            <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex items-center justify-between sm:justify-start gap-2 text-[10px] font-bold uppercase tracking-wider">
                                    <div className="flex items-center gap-1.5 truncate">
                                        <span className="text-orange-600">{ch.name}</span>
                                        <span className="text-slate-300">•</span>
                                        <span className="text-slate-500">{ch.visitors} visitors</span>
                                    </div>
                                    <span className="text-emerald-600 shrink-0">{ch.status}</span>
                                </div>
                                <div className="flex items-center gap-3 text-[11px] text-slate-500">
                                    <span>
                                        Sales: <strong className="text-emerald-600">{ch.sales}</strong>
                                    </span>
                                </div>
                            </div>
                        </div>
                    ))}
                </ResourceState>
            </div>

            <div className="bg-slate-900 text-white rounded-xl overflow-hidden border border-slate-800">
                <button
                    onClick={() => setShowAttributionInfo(!showAttributionInfo)}
                    className="w-full p-3.5 sm:p-4 flex items-center justify-between text-left"
                >
                    <div>
                        <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wider">
                            Unified MCOM Mall &amp; Ticket Referral Attribution
                        </h3>
                        <p className="text-[11px] text-slate-400">
                            How product clicks, ticket invites, and MCOM Rewards sync to your revenue ledger.
                        </p>
                    </div>
                    <ChevronDown
                        className={`w-4 h-4 text-slate-400 transition-transform shrink-0 ${
                            showAttributionInfo ? "rotate-180" : ""
                        }`}
                    />
                </button>
                {showAttributionInfo && (
                    <div className="px-3.5 pb-4 sm:px-4 pt-2 border-t border-slate-800 text-xs text-slate-300 space-y-1.5">
                        <p>• Every booth product click carries your Exhibitor ID to MCOM Mall for instant order attribution.</p>
                        <p>• Ticket referral links allow you to assign complimentary or discounted passes directly to VIP clients.</p>
                    </div>
                )}
            </div>
        </div>
    );
}
