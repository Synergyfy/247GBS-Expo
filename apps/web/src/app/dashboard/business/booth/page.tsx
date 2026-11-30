"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { RefreshCw, ExternalLink, Lock } from "lucide-react";
import { useApiResource } from "@/lib/useApiResource";
import ResourceState, { recordText } from "../_components/resource-state";

interface Booth {
    id: string;
    name: string;
    logo?: string;
    banner?: string;
    description?: string;
    location?: string;
    phoneNumber?: string;
    email?: string;
    website?: string;
    contactName?: string;
    contactTitle?: string;
    publicEmail?: string;
    phoneDisplay?: string;
    tagline?: string;
    settlementRule?: string;
    autoPayout?: boolean;
}

function initials(name: string) {
    return name
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() || "")
        .join("") || "EX";
}

function boothImage(src: string | undefined, alt: string, className: string) {
    if (src?.startsWith("http")) {
        return <img src={src} alt={alt} className={className} />;
    }
    return <Image src={src || "/main_stage_banner.png"} alt={alt} fill className={className} />;
}

export default function MyBoothPage() {
    const boothResource = useApiResource<Booth>("/business/booth/me");
    const [activeTab, setActiveTab] = useState("branding");
    const booth = boothResource.data;

    return (
        <div className="w-full space-y-4 sm:space-y-5 pb-28">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2.5 pb-2 border-b border-slate-200/80">
                <div>
                    <h1 className="text-sm sm:text-base lg:text-lg font-extrabold text-slate-900 tracking-tight uppercase">
                        My Booth &amp; Storefront
                    </h1>
                    <p className="text-[11px] sm:text-xs text-slate-500 font-medium">
                        Logo, banner, and profile details are loaded from your business profile.
                    </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                    <button
                        type="button"
                        onClick={() => void boothResource.reload()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-700 hover:bg-slate-50 transition-all shadow-xs"
                    >
                        <RefreshCw className={`w-3.5 h-3.5 text-orange-600 ${boothResource.loading ? "animate-spin" : ""}`} />
                        Refresh
                    </button>
                    <Link
                        href="/dashboard/business/booth/preview"
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-900 text-white rounded-lg text-xs font-bold hover:bg-orange-600 transition-colors"
                    >
                        Live View <ExternalLink className="w-3 h-3" />
                    </Link>
                </div>
            </div>

            <div className="flex gap-4 border-b border-slate-200 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">
                {[
                    { id: "branding", label: "Branding Profile" },
                    { id: "information", label: "Storefront Info" },
                    { id: "contact", label: "Booth Contact" },
                ].map((tab) => (
                    <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                        className={`pb-2.5 font-bold text-xs uppercase tracking-wider transition-colors relative whitespace-nowrap shrink-0 ${
                            activeTab === tab.id ? "text-orange-600" : "text-slate-400 hover:text-slate-900"
                        }`}
                    >
                        {tab.label}
                        {activeTab === tab.id && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-orange-600 rounded-t-full" />}
                    </button>
                ))}
            </div>

            {boothResource.error && (
                <div className="bg-white rounded-xl border border-red-100 px-4 py-3 text-xs font-medium text-red-600">
                    {boothResource.error}
                </div>
            )}

            <ResourceState loading={boothResource.loading} error={boothResource.error} empty={!booth} emptyText="No booth assigned">
                <div className="w-full">
                    {activeTab === "branding" && (
                        <div className="w-full space-y-3.5">
                            <div className="px-0.5">
                                <h3 className="font-bold text-xs sm:text-sm text-slate-900 uppercase tracking-tight">Brand Assets</h3>
                                <p className="text-[11px] text-slate-500">Company logo and cover banner are loaded from your booth profile.</p>
                            </div>
                            <div className="w-full rounded-xl overflow-hidden bg-slate-900 border border-slate-800 shadow-sm">
                                <div className="h-32 sm:h-44 relative w-full">
                                    {boothImage(booth?.banner, "Booth Banner", "object-cover opacity-75")}
                                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/40 to-transparent" />
                                </div>
                                <div className="p-3.5 sm:p-4 bg-slate-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                    <div className="flex items-center gap-3">
                                        <div className="w-12 h-12 rounded-xl bg-slate-700 border border-white/20 text-white font-extrabold text-sm flex items-center justify-center shadow-md shrink-0">
                                            {initials(recordText(booth ?? {}, ["name"], "EX"))}
                                        </div>
                                        <div className="min-w-0">
                                            <span className="text-[10px] font-bold text-orange-400 uppercase tracking-wider block">
                                                Entity ID: {booth?.id || "Not provided"}
                                            </span>
                                            <h4 className="text-sm font-extrabold text-white uppercase tracking-tight truncate">
                                                {recordText(booth ?? {}, ["name"], "No business name recorded")}
                                            </h4>
                                            <p className="text-[11px] text-slate-400 truncate">
                                                {recordText(booth ?? {}, ["location"], "No booth assigned")}
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                                <div className="p-3 bg-white rounded-xl border border-slate-200/80 shadow-xs">
                                    <span className="text-[10px] font-bold text-slate-400 uppercase block">Legal Entity Name</span>
                                    <span className="font-bold text-slate-900">{recordText(booth ?? {}, ["name"], "Not provided")}</span>
                                </div>
                                <div className="p-3 bg-white rounded-xl border border-slate-200/80 shadow-xs">
                                    <span className="text-[10px] font-bold text-slate-400 uppercase block">Public Email</span>
                                    <span className="font-bold text-slate-700">{recordText(booth ?? {}, ["publicEmail", "email"], "Not provided")}</span>
                                </div>
                                <div className="p-3 bg-white rounded-xl border border-slate-200/80 shadow-xs">
                                    <span className="text-[10px] font-bold text-slate-400 uppercase block">Settlement</span>
                                    <span className="font-bold text-slate-700">{recordText(booth ?? {}, ["settlementRule"], "Not provided")}</span>
                                </div>
                            </div>
                        </div>
                    )}

                    {activeTab !== "branding" && (
                        <div className="w-full bg-white rounded-xl border border-slate-200/80 shadow-sm p-4 sm:p-5 space-y-4">
                            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                                <div>
                                    <div className="flex items-center gap-2">
                                        <h3 className="font-bold text-xs sm:text-sm text-slate-900 uppercase tracking-tight">
                                            {activeTab === "information" ? "Storefront Details" : "Booth Contact"}
                                        </h3>
                                        <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded border border-slate-200 flex items-center gap-1 whitespace-nowrap shrink-0">
                                            <Lock className="w-2.5 h-2.5" /> Read-Only
                                        </span>
                                    </div>
                                    <p className="text-[11px] text-slate-500 mt-0.5">Information loaded from your booth registration profile.</p>
                                </div>
                            </div>

                            <div className="space-y-4">
                                {(activeTab === "information"
                                    ? [
                                          { label: "Booth Display Name", value: recordText(booth ?? {}, ["name"], "Not provided") },
                                          { label: "Short Booth Tagline", value: recordText(booth ?? {}, ["tagline"], "Not provided") },
                                          { label: "Full Exhibitor Description", value: recordText(booth ?? {}, ["description"], "Not provided") },
                                      ]
                                    : [
                                          { label: "Booth Representative Name", value: recordText(booth ?? {}, ["contactName"], "Not provided") },
                                          { label: "Role / Title", value: recordText(booth ?? {}, ["contactTitle"], "Not provided") },
                                          { label: "Public Booth Email", value: recordText(booth ?? {}, ["publicEmail", "email"], "Not provided") },
                                          { label: "Direct Phone / WhatsApp", value: recordText(booth ?? {}, ["phoneDisplay", "phoneNumber"], "Not provided") },
                                      ]
                                ).map((field) => (
                                    <div key={field.label} className="space-y-1">
                                        <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">{field.label}</label>
                                        <div className="w-full px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900">
                                            {field.value}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </ResourceState>
        </div>
    );
}
