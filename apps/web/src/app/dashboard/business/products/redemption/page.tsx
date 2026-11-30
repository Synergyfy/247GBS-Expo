"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, QrCode, Package, Search, CheckCircle2 } from "lucide-react";
import Modal from "@/app/component/Modal";
import { api } from "@/lib/api";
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
    user?: { name?: string; email?: string };
    items?: Array<{ product?: { name?: string }; quantity?: number }>;
}

function formatTime(value: string) {
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return "Unknown";
    return parsed.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
}

export default function RedemptionPage() {
    const statsResource = useApiResource<RedemptionStats>("/dashboard/business/products/redemption/stats");
    const historyResource = useApiResource<RedemptionOrder[]>("/dashboard/business/products/redemption/history");
    const [identifier, setIdentifier] = useState("");
    const [orders, setOrders] = useState<RedemptionOrder[]>([]);
    const [lookupError, setLookupError] = useState<string | null>(null);
    const [actionError, setActionError] = useState<string | null>(null);
    const [isLooking, setIsLooking] = useState(false);
    const [redeemTarget, setRedeemTarget] = useState<RedemptionOrder | null>(null);
    const [isSaving, setIsSaving] = useState(false);

    const stats = statsResource.data;
    const history = historyResource.data ?? [];

    const handleLookup = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!identifier.trim()) return;
        setIsLooking(true);
        setLookupError(null);
        setOrders([]);
        try {
            const result = await api.get<RedemptionOrder[]>(
                `/dashboard/business/products/redemption/visitor/${encodeURIComponent(identifier.trim())}`,
            );
            setOrders(Array.isArray(result) ? result : []);
        } catch (err) {
            setLookupError(err instanceof Error ? err.message : "Unable to find visitor orders");
        } finally {
            setIsLooking(false);
        }
    };

    const handleRedeem = async () => {
        if (!redeemTarget) return;
        setIsSaving(true);
        setActionError(null);
        try {
            await api.post(`/dashboard/business/products/redemption/redeem/${encodeURIComponent(redeemTarget.id)}`);
            await Promise.all([statsResource.reload(), historyResource.reload()]);
            setOrders((current) => current.filter((order) => order.id !== redeemTarget.id));
            setRedeemTarget(null);
        } catch (err) {
            setActionError(err instanceof Error ? err.message : "Unable to redeem order");
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="w-full space-y-4 sm:space-y-5 pb-12">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-slate-200/80">
                <div>
                    <h1 className="text-sm sm:text-base lg:text-lg font-extrabold text-slate-900 tracking-tight uppercase">
                        MCOM Mall Voucher Redemptions
                    </h1>
                    <p className="text-[11px] sm:text-xs text-slate-500 font-medium">
                        Scan a visitor QR code or order ID to redeem pending purchases.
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

            {(statsResource.error || historyResource.error || lookupError || actionError) && (
                <div className="bg-white rounded-xl border border-red-100 px-4 py-3 text-xs font-medium text-red-600">
                    {actionError || lookupError || statsResource.error || historyResource.error}
                </div>
            )}

            <div className="flex lg:grid lg:grid-cols-3 gap-2.5 sm:gap-4 overflow-x-auto no-scrollbar snap-x snap-mandatory -mx-4 px-4 sm:mx-0 sm:px-0 pb-1">
                {[
                    { label: "Redeemed", value: String(stats?.redeemed ?? 0), sub: "Picked up", icon: CheckCircle2, color: "text-emerald-600" },
                    { label: "Pending", value: String(Math.max((stats?.total ?? 0) - (stats?.redeemed ?? 0), 0)), sub: "Awaiting collection", icon: QrCode, color: "text-orange-600" },
                    { label: "Queue Time", value: stats?.queueTime || "—", sub: `${stats?.activeStaff ?? 0} active staff`, icon: Package, color: "text-blue-600" },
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

            <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-3.5 sm:p-4">
                <form onSubmit={handleLookup} className="flex gap-2">
                    <div className="relative flex-1">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                            type="text"
                            value={identifier}
                            onChange={(e) => setIdentifier(e.target.value)}
                            placeholder="Visitor QR code or order ID"
                            className="w-full pl-8 pr-3 py-2 border border-slate-200 rounded-lg text-xs text-slate-900 focus:outline-none focus:border-orange-500"
                        />
                    </div>
                    <button
                        type="submit"
                        disabled={isLooking}
                        className="px-4 py-2 bg-slate-900 text-white rounded-lg text-xs font-bold uppercase tracking-wider hover:bg-orange-600 disabled:opacity-60 whitespace-nowrap shrink-0"
                    >
                        {isLooking ? "Searching..." : "Find"}
                    </button>
                </form>
            </div>

            <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm divide-y divide-slate-100">
                <div className="p-3.5 sm:p-4 flex items-center justify-between gap-2">
                    <h2 className="text-xs sm:text-sm font-bold text-slate-900 uppercase tracking-wider">Redeemable Orders</h2>
                    <span className="text-[11px] font-bold text-slate-400 whitespace-nowrap shrink-0">{orders.length} orders</span>
                </div>
                {lookupError ? (
                    <div className="p-8 text-center text-xs text-red-600">{lookupError}</div>
                ) : orders.length === 0 ? (
                    <div className="p-8 text-center text-xs text-slate-500">No redemptions recorded</div>
                ) : (
                    orders.map((order) => (
                        <div key={order.id} className="p-3.5 sm:p-4 hover:bg-slate-50/70 transition-colors space-y-1">
                            <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider">
                                <div className="flex items-center gap-1.5 truncate">
                                    <span className="text-slate-900 font-extrabold">{order.id}</span>
                                    <span className="text-slate-300">•</span>
                                    <span className="text-slate-400">{formatTime(order.createdAt)}</span>
                                </div>
                                <span className="text-orange-600 shrink-0">{recordText(order, ["status"], "PENDING")}</span>
                            </div>
                            <p className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                                {recordText(order.user ?? {}, ["name", "email"], "Visitor")}
                            </p>
                            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                                <span className="truncate">
                                    {(order.items ?? []).map((item) => recordText(item.product ?? {}, ["name"], "Product")).join(", ") || "No items"}
                                </span>
                                <button
                                    type="button"
                                    onClick={() => setRedeemTarget(order)}
                                    className="px-3 py-1.5 bg-orange-600 text-white rounded-lg text-[11px] font-bold uppercase tracking-wider hover:bg-orange-700 whitespace-nowrap shrink-0"
                                >
                                    Redeem
                                </button>
                            </div>
                        </div>
                    ))
                )}
            </div>

            <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm divide-y divide-slate-100">
                <div className="p-3.5 sm:p-4 flex items-center justify-between gap-2">
                    <h2 className="text-xs sm:text-sm font-bold text-slate-900 uppercase tracking-wider">Recent Redemptions</h2>
                    <span className="text-[11px] font-bold text-slate-400 whitespace-nowrap shrink-0">{history.length} orders</span>
                </div>
                <ResourceState loading={historyResource.loading} error={historyResource.error} empty={history.length === 0} emptyText="No redemptions recorded">
                    {history.map((order) => (
                        <div key={order.id} className="p-3.5 sm:p-4 hover:bg-slate-50/70 transition-colors space-y-1">
                            <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider">
                                <span className="text-slate-900 font-extrabold">{order.id}</span>
                                <span className="text-emerald-600 shrink-0">PICKED_UP</span>
                            </div>
                            <p className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                                {recordText(order.user ?? {}, ["name", "email"], "Visitor")}
                            </p>
                            <p className="text-[11px] text-slate-500 truncate">
                                {(order.items ?? []).map((item) => recordText(item.product ?? {}, ["name"], "Product")).join(", ") || "No items"}
                            </p>
                        </div>
                    ))}
                </ResourceState>
            </div>

            <Modal isOpen={!!redeemTarget} onClose={() => setRedeemTarget(null)} title="Redeem Order" maxWidth="sm">
                <div className="space-y-4">
                    <p className="text-xs text-slate-600">Redeem order {redeemTarget?.id} and mark it as picked up?</p>
                    {actionError && <p className="text-xs font-bold text-red-600">{actionError}</p>}
                    <div className="flex justify-end gap-2">
                        <button type="button" onClick={() => setRedeemTarget(null)} className="px-3.5 py-2 border border-slate-200 rounded-lg text-xs font-bold text-slate-600">
                            Cancel
                        </button>
                        <button
                            type="button"
                            onClick={() => void handleRedeem()}
                            disabled={isSaving}
                            className="px-4 py-2 bg-orange-600 text-white rounded-lg text-xs font-bold uppercase tracking-wider hover:bg-orange-700 disabled:opacity-60 whitespace-nowrap shrink-0"
                        >
                            {isSaving ? "Saving..." : "Redeem"}
                        </button>
                    </div>
                </div>
            </Modal>
        </div>
    );
}
