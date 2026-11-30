"use client";

import React from "react";
import { RefreshCw } from "lucide-react";
import { useApiResource } from "@/lib/useApiResource";
import ResourceState, { recordText } from "../../_components/resource-state";
import SettingsTabs from "../../_components/settings-tabs";

interface IntegrationItem {
    name: string;
    status: string;
    type: string;
}

interface IntegrationGroup {
    category: string;
    integrations: IntegrationItem[];
}

export default function BusinessIntegrationsPage() {
    const integrationsResource = useApiResource<IntegrationGroup[]>("/dashboard/business/settings/integrations");
    const groups = integrationsResource.data ?? [];

    return (
        <div className="space-y-5 pb-12">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-slate-200/80">
                <div>
                    <h1 className="text-sm sm:text-base lg:text-lg font-extrabold text-slate-900 tracking-tight uppercase">
                        MCOM &amp; CHS Ecosystem Integrations
                    </h1>
                    <p className="text-[11px] sm:text-xs text-slate-500 font-medium mt-0.5">
                        Manage your live bridges to Central Hub Solution (CHS), MCOM Mall, and MCOM Rewards.
                    </p>
                </div>
                <button
                    type="button"
                    onClick={() => void integrationsResource.reload()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 text-slate-700 rounded-lg text-[11px] font-bold uppercase tracking-wider hover:bg-slate-50 transition-all self-start sm:self-auto whitespace-nowrap shrink-0"
                >
                    <RefreshCw className={`w-3.5 h-3.5 ${integrationsResource.loading ? "animate-spin" : ""}`} />
                    Refresh
                </button>
            </div>

            <SettingsTabs />

            <div className="space-y-4">
                <ResourceState
                    loading={integrationsResource.loading}
                    error={integrationsResource.error}
                    empty={groups.length === 0}
                    emptyText="No integrations available"
                >
                    {groups.map((group, index) => (
                        <div key={`${group.category}-${index}`} className="bg-white rounded-xl border border-slate-200/80 shadow-sm divide-y divide-slate-100">
                            <div className="p-3.5 sm:p-4">
                                <h2 className="text-xs sm:text-sm font-bold text-slate-900 uppercase tracking-wider">
                                    {recordText(group, ["category"], "Integration")}
                                </h2>
                            </div>
                            {(group.integrations ?? []).map((integration, itemIndex) => (
                                <div key={`${integration.name}-${itemIndex}`} className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                    <div className="min-w-0">
                                        <p className="text-xs sm:text-sm font-bold text-slate-900 truncate">{recordText(integration, ["name"], "Unnamed service")}</p>
                                        <p className="text-[11px] text-slate-500 mt-0.5">{recordText(integration, ["type"], "SERVICE")}</p>
                                    </div>
                                    <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 whitespace-nowrap shrink-0">
                                        {recordText(integration, ["status"], "Unknown")}
                                    </span>
                                </div>
                            ))}
                        </div>
                    ))}
                </ResourceState>
            </div>
        </div>
    );
}
