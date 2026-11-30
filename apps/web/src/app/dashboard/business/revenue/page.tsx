"use client";

import React, { useState } from "react";
import {
    Wallet,
    TrendingUp,
    ArrowUpRight,
    Clock,
    Download,
    ChevronDown,
    PoundSterling,
} from "lucide-react";
import Modal from "@/app/component/Modal";
import { useApiResource } from "@/lib/useApiResource";
import ResourceState, { recordText } from "../_components/resource-state";

interface WalletInfo {
    balance?: string;
    monthlyGrowth?: string;
    available?: string;
    pending?: string;
    disputeHolds?: string;
    refundReserve?: string;
}

interface PayoutInfo {
    nextSettlement?: string;
    estimatedAmount?: string;
    settlementRule?: string;
    autoPayout?: boolean;
}

interface LedgerEntry {
    name?: string;
    type?: string;
    status?: string;
    amount?: string;
    date?: string;
}

export default function BusinessRevenuePage() {
    const walletResource = useApiResource<WalletInfo>("/dashboard/business/revenue/wallet");
    const payoutResource = useApiResource<PayoutInfo>("/dashboard/business/revenue/payouts");
    const ledgerResource = useApiResource<LedgerEntry[]>("/dashboard/business/revenue/ledger");
    const [isPayoutModalOpen, setIsPayoutModalOpen] = useState(false);
    const [showSplitRules, setShowSplitRules] = useState(false);

    const wallet = walletResource.data ?? {};
    const payout = payoutResource.data ?? {};
    const transactions = ledgerResource.data ?? [];

    const exportCsv = () => {
        const header = "Name,Type,Status,Amount,Date";
        const rows = transactions.map((txn) =>
            [
                txn.name ?? "",
                txn.type ?? "",
                txn.status ?? "",
                txn.amount ?? "",
                txn.date ?? "",
            ]
                .map((value) => `"${value.replace(/"/g, '""')}"`)
                .join(","),
        );
        const blob = new Blob([[header, ...rows].join("\n")], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = "247GBS-Settlement-Ledger.csv";
        anchor.click();
        URL.revokeObjectURL(url);
    };

    return (
        <div className="space-y-5 pb-28">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-slate-200/80">
                <div>
                    <h1 className="text-sm sm:text-base lg:text-lg font-extrabold text-slate-900 tracking-tight uppercase">
                        Revenue Ledger &amp; Payouts
                    </h1>
                    <p className="text-[11px] sm:text-xs text-slate-500 font-medium mt-0.5">
                        Track wallet balances, settlement timing, and recent ledger activity.
                    </p>
                </div>

                <button
                    onClick={() => setIsPayoutModalOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-white border border-slate-200 text-slate-700 rounded-lg text-[11px] font-bold uppercase tracking-wider hover:border-orange-500 hover:text-orange-600 transition-all whitespace-nowrap shrink-0"
                >
                    <ArrowUpRight className="w-3.5 h-3.5" /> Payout Info
                </button>
            </div>

            {(walletResource.error || payoutResource.error || ledgerResource.error) && (
                <div className="bg-white rounded-xl border border-red-100 px-4 py-3 text-xs font-medium text-red-600">
                    {walletResource.error || payoutResource.error || ledgerResource.error}
                </div>
            )}

            <div>
                <div className="flex lg:grid lg:grid-cols-4 gap-2.5 sm:gap-4 overflow-x-auto no-scrollbar snap-x snap-mandatory -mx-4 px-4 sm:mx-0 sm:px-0 pb-1">
                    {[
                        { label: "Available Balance", value: `£${wallet.available ?? "0.00"}`, sub: wallet.monthlyGrowth || "No balance available", icon: Wallet, color: "text-emerald-600" },
                        { label: "Wallet Balance", value: `£${wallet.balance ?? "0.00"}`, sub: `Reserve: £${wallet.refundReserve ?? "0.00"}`, icon: TrendingUp, color: "text-orange-600" },
                        { label: "Pending Clearance", value: `£${wallet.pending ?? "0.00"}`, sub: `Disputes: £${wallet.disputeHolds ?? "0.00"}`, icon: Clock, color: "text-amber-600" },
                        { label: "Next Settlement", value: `£${payout.estimatedAmount ?? "0.00"}`, sub: payout.nextSettlement || "No schedule available", icon: PoundSterling, color: "text-blue-600" },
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
                                {walletResource.loading || payoutResource.loading ? "..." : stat.value}
                            </p>
                            <p className="text-[10px] text-slate-500 font-medium mt-0.5 truncate">{stat.sub}</p>
                        </div>
                    ))}
                </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm divide-y divide-slate-100">
                <div className="p-3.5 sm:p-4 flex items-center justify-between gap-2">
                    <h2 className="text-xs sm:text-sm font-bold text-slate-900 uppercase tracking-wider">
                        Recent Settlement Ledger
                    </h2>
                    <button
                        type="button"
                        onClick={exportCsv}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 hover:text-orange-600 cursor-pointer whitespace-nowrap shrink-0"
                    >
                        <Download className="w-3.5 h-3.5" /> Export CSV
                    </button>
                </div>

                <ResourceState
                    loading={ledgerResource.loading}
                    error={ledgerResource.error}
                    empty={transactions.length === 0}
                    emptyText="No settlements recorded"
                >
                    {transactions.map((txn, index) => (
                        <div key={`${txn.date}-${index}`} className="p-3.5 sm:p-4 hover:bg-slate-50/70 transition-colors space-y-1.5">
                            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider">
                                <div className="flex items-center gap-1.5 text-slate-400">
                                    <span className="font-mono text-slate-800 font-extrabold">#{index + 1}</span>
                                    <span>•</span>
                                    <span>{txn.date}</span>
                                </div>
                                <span className={txn.status === "Completed" ? "text-emerald-600" : "text-amber-600"}>
                                    {txn.status}
                                </span>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                                <p className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
                                    {txn.name} <span className="text-slate-400 font-semibold text-xs">({txn.type})</span>
                                </p>
                                <span
                                    className={`text-xs sm:text-sm font-extrabold shrink-0 ${
                                        txn.amount?.startsWith("+") ? "text-emerald-600" : "text-slate-900"
                                    }`}
                                >
                                    {txn.amount}
                                </span>
                            </div>
                        </div>
                    ))}
                </ResourceState>
            </div>

            <div className="bg-slate-900 text-white rounded-xl overflow-hidden border border-slate-800">
                <button
                    onClick={() => setShowSplitRules(!showSplitRules)}
                    className="w-full p-3.5 sm:p-4 flex items-center justify-between text-left"
                >
                    <div>
                        <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wider">Commission Splits</h3>
                        <p className="text-[11px] text-slate-400">
                            View how MCOM Mall sales and event pass splits are calculated.
                        </p>
                    </div>
                    <ChevronDown
                        className={`w-4 h-4 text-slate-400 transition-transform shrink-0 ${
                            showSplitRules ? "rotate-180" : ""
                        }`}
                    />
                </button>
                {showSplitRules && (
                    <div className="px-3.5 pb-4 sm:px-4 pt-2 border-t border-slate-800 text-xs text-slate-300 space-y-1.5">
                        <p>• <strong className="text-white">MCOM Mall Orders:</strong> fees follow your active checkout agreement.</p>
                        <p>• <strong className="text-white">Event Passes:</strong> splits follow the selected Admin Ticket Template.</p>
                    </div>
                )}
            </div>

            <Modal isOpen={isPayoutModalOpen} onClose={() => setIsPayoutModalOpen(false)} title="Payout Schedule">
                <div className="py-4 space-y-2 text-xs">
                    <p className="font-bold text-slate-900">Next settlement: {recordText(payout, ["nextSettlement"], "Not scheduled")}</p>
                    <p className="text-slate-600">Estimated amount: £{recordText(payout, ["estimatedAmount"], "0.00")}</p>
                    <p className="text-slate-600">Rule: {recordText(payout, ["settlementRule"], "T+3")}</p>
                    <p className="text-slate-600">Auto payout: {payout.autoPayout ? "Enabled" : "Disabled"}</p>
                </div>
                <div className="flex justify-end">
                    <button
                        type="button"
                        onClick={() => setIsPayoutModalOpen(false)}
                        className="px-3.5 py-2 border border-slate-200 rounded-lg text-xs font-bold text-slate-600"
                    >
                        Close
                    </button>
                </div>
            </Modal>
        </div>
    );
}
