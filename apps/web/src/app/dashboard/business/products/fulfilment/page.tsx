"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, ShoppingBag, Package } from "lucide-react";
import { useApiResource } from "@/lib/useApiResource";
import ResourceState, { recordText } from "../../_components/resource-state";

interface RedemptionStats {
    redeemed: number;
    total: number;
    queueTime: string;
    activeStaff: number;
}

interface RedemptionOrder {
    id: string;
    status: string;
    totalAmount: string | number;
    createdAt: string;
    updatedAt: string;
    user?: { name?: string; email?: string };
    items?: Array<{ product?: { name?: string }; quantity?: number }>;
}

function formatTime(value: string) {
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return "Unknown";
    return parsed.toLocaleString("en-GB", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
    });
}

export default function OrderFulfilmentPage() {
    const statsResource = useApiResource<RedemptionStats>("/dashboard/business/products/redemption/stats");
    const historyResource = useApiResource<RedemptionOrder[]>("/dashboard/business/products/redemption/history");
    const stats = statsResource.data;
    const orders = historyResource.data ?? [];

    return (
        <div className="w-full space-y-4 sm:space-y-5 pb-12">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-slate-200/80">
                <div>
                    <h1 className="text-sm sm:text-base lg:text-lg font-extrabold text-slate-900 tracking-tight uppercase">
                        MCOM Mall Fulfilment &amp; Orders
                    </h1>
                    <p className="text-[11px] sm:text-xs text-slate-500 font-medium">
                        Track picked-up orders and active fulfilment queue for your booth.
                    </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                    <Link
                        href="/dashboard/business/products"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-orange-600 text-white rounded-lg text-xs font-bold hover:bg-orange-700 transition-colors whitespace-nowrap shrink-0"
                    >
                        <Package className="w-3.5 h-3.5" /> Products
                    </Link>
                    <Link
                        href="/dashboard/business"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 text-slate-700 rounded-lg text-xs font-bold hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                    >
                        <ArrowLeft className="w-3.5 h-3.5" /> Overview
                    </Link>
                </div>
            </div>

            {(statsResource.error || historyResource.error) && (
                <div className="bg-white rounded-xl border border-red-100 px-4 py-3 text-xs font-medium text-red-600">
                    {statsResource.error || historyResource.error}
                </div>
            )}

            <div className="flex lg:grid lg:grid-cols-3 gap-2.5 sm:gap-4 overflow-x-auto no-scrollbar snap-x snap-mandatory -mx-4 px-4 sm:mx-0 sm:px-0 pb-1">
                {[
                    { label: "Orders Redeemed", value: String(stats?.redeemed ?? 0), sub: "Picked up", icon: ShoppingBag, color: "text-emerald-600" },
                    { label: "Total Orders", value: String(stats?.total ?? 0), sub: "Including queue", icon: Package, color: "text-blue-600" },
                    { label: "Queue Time", value: stats?.queueTime || "—", sub: `${stats?.activeStaff ?? 0} active staff`, icon: ShoppingBag, color: "text-orange-600" },
                ].map((stat, index) => (
                    <div key={index} className="w-[42%] min-w-[144px] sm:w-[190px] lg:w-auto shrink-0 snap-start bg-white p-3.5 sm:p-4 rounded-xl border border-slate-200/80 shadow-sm">
                        <div className="flex items-center justify-between gap-1.5 mb-1">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 truncate">{stat.label}</span>
                            <stat.icon className={`w-3.5 h-3.5 shrink-0 ${stat.color}`} />
                        </div>
                        <p className="text-base sm:text-xl font-extrabold text-slate-900 tracking-tight">{stat.value}</p>
                        <p className="text-[10px] text-slate-500 font-medium mt-0.5 truncate">{stat.sub}</p>
                    </div>
                ))}
            </div>

            <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm divide-y divide-slate-100">
                <div className="p-3.5 sm:p-4 flex items-center justify-between gap-2">
                    <h2 className="text-xs sm:text-sm font-bold text-slate-900 uppercase tracking-wider">Recently Redeemed Orders</h2>
                    <span className="text-[11px] font-bold text-slate-400 whitespace-nowrap shrink-0">{orders.length} orders</span>
                </div>
                <ResourceState
                    loading={historyResource.loading}
                    error={historyResource.error}
                    empty={orders.length === 0}
                    emptyText="No orders recorded"
                >
                    {orders.map((order) => (
                        <div key={order.id} className="p-3.5 sm:p-4 hover:bg-slate-50/70 transition-colors space-y-1">
                            <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider">
                                <div className="flex items-center gap-1.5 truncate">
                                    <span className="text-slate-900 font-extrabold">{order.id}</span>
                                    <span className="text-slate-300">•</span>
                                    <span className="text-slate-400">{formatTime(order.updatedAt || order.createdAt)}</span>
                                </div>
                                <span className="text-emerald-600 shrink-0">{recordText(order, ["status"], "PICKED_UP")}</span>
                            </div>
                            <p className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                                {recordText(order.user ?? {}, ["name", "email"], "Visitor")}
                            </p>
                            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                                <span className="truncate">
                                    {(order.items ?? []).map((item) => recordText(item.product ?? {}, ["name"], "Product")).join(", ") || "No items"}
                                </span>
                                <span className="font-extrabold text-slate-700">£{Number(order.totalAmount || 0).toLocaleString()}</span>
                            </div>
                        </div>
                    ))}
                </ResourceState>
            </div>
        </div>
    );
}
