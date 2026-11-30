"use client";

import React from "react";
import { RefreshCw } from "lucide-react";
import { useApiResource } from "@/lib/useApiResource";
import ResourceState, { recordText } from "../../_components/resource-state";
import SettingsTabs from "../../_components/settings-tabs";

interface AuditLog {
    id: string;
    type: string;
    title: string;
    detail: string;
    timestamp: string;
    status: string;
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

export default function BusinessAuditLogsPage() {
    const auditsResource = useApiResource<AuditLog[]>("/dashboard/business/settings/audit-logs");
    const logs = auditsResource.data ?? [];

    return (
        <div className="space-y-5 pb-12">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-slate-200/80">
                <div>
                    <h1 className="text-sm sm:text-base lg:text-lg font-extrabold text-slate-900 tracking-tight uppercase">
                        Security &amp; Exhibitor Audit Trail
                    </h1>
                    <p className="text-[11px] sm:text-xs text-slate-500 font-medium mt-0.5">
                        Immutable log of CHS sync events, MCOM catalog imports, ticket cap updates, and payouts.
                    </p>
                </div>
                <button
                    type="button"
                    onClick={() => void auditsResource.reload()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 text-slate-700 rounded-lg text-[11px] font-bold uppercase tracking-wider hover:bg-slate-50 transition-all self-start sm:self-auto whitespace-nowrap shrink-0"
                >
                    <RefreshCw className={`w-3.5 h-3.5 ${auditsResource.loading ? "animate-spin" : ""}`} />
                    Refresh
                </button>
            </div>

            <SettingsTabs />

            <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm divide-y divide-slate-100">
                <ResourceState loading={auditsResource.loading} error={auditsResource.error} empty={logs.length === 0} emptyText="No audit events recorded">
                    {logs.map((log) => (
                        <div key={log.id} className="p-3.5 sm:p-4 hover:bg-slate-50/70 transition-colors space-y-1">
                            <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider">
                                <div className="flex items-center gap-1.5 truncate">
                                    <span className="text-slate-900 font-extrabold">{recordText(log, ["type"], "EVENT")}</span>
                                    <span className="text-slate-300">•</span>
                                    <span className="text-slate-400">{formatTime(log.timestamp)}</span>
                                </div>
                                <span className="text-emerald-600 shrink-0">{recordText(log, ["status"], "OK")}</span>
                            </div>
                            <p className="text-xs sm:text-sm font-bold text-slate-900">{recordText(log, ["title"], "Audit event")}</p>
                            <p className="text-[11px] text-slate-500">{recordText(log, ["detail"], "")}</p>
                        </div>
                    ))}
                </ResourceState>
            </div>
        </div>
    );
}
