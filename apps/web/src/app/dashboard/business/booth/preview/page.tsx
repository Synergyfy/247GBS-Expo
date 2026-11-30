"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
    ArrowLeft,
    ExternalLink,
    Play,
    X,
    Mail,
    MapPin,
    Calendar,
    ChevronDown,
    ShoppingBag,
    Eye,
    Edit3,
} from "lucide-react";
import { PlatformItem } from "@/lib/api";
import { useApiResource } from "@/lib/useApiResource";
import { usePlatformResource } from "@/lib/usePlatformResource";
import ResourceState, { recordText } from "../../_components/resource-state";

interface Booth {
    id: string;
    name: string;
    logo?: string;
    banner?: string;
    description?: string;
    location?: string;
    website?: string;
    contactName?: string;
    contactTitle?: string;
    publicEmail?: string;
    phoneDisplay?: string;
    phoneNumber?: string;
    email?: string;
    tagline?: string;
    category?: string;
}

interface ApiProduct {
    id: string;
    name: string;
    description?: string | null;
    price: number | string;
    image?: string | null;
}

interface BoothSession {
    id: string;
    title: string;
    time: string;
    hall: string;
}

interface EventsResponse {
    events: Array<{ id: string; name?: string }>;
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

export default function BusinessBoothLivePreviewPage() {
    const boothResource = useApiResource<Booth>("/business/booth/me");
    const productsResource = useApiResource<ApiProduct[]>("/dashboard/business/products");
    const linksResource = usePlatformResource<PlatformItem>("product_link");
    const eventsResource = useApiResource<EventsResponse>("/dashboard/business/events");
    const [activeTab, setActiveTab] = useState("products");
    const [scheduleExpanded, setScheduleExpanded] = useState(false);
    const [isPlayingVideo, setIsPlayingVideo] = useState(false);

    const booth = boothResource.data;
    const eventId = eventsResource.data?.events?.[0]?.id || "";
    const sessionsResource = useApiResource<BoothSession[]>(
        eventId ? `/dashboard/business/events/${encodeURIComponent(eventId)}/sessions` : null,
        eventId,
    );

    const links = linksResource.data ?? [];
    const products = (productsResource.data ?? []).map((product) => {
        const link = links.find((item) => recordText(item, ["productId"], "") === product.id);
        return {
            id: product.id,
            name: product.name,
            description: product.description || "",
            price: recordText(product, ["price"], "0"),
            image: recordText(product, ["image"], "/hero.webp") || "/hero.webp",
            mcomUrl: recordText(link, ["mcomUrl"], ""),
            buttonLabel: recordText(link, ["buttonLabel"], "Buy Now"),
        };
    });
    const sessions = sessionsResource.data ?? [];

    return (
        <div className="w-full max-w-7xl mx-auto space-y-4 sm:space-y-5 pb-24 lg:pb-10">
            <div className="flex flex-wrap items-center justify-between gap-2.5 pb-2.5 border-b border-slate-200/80">
                <Link
                    href="/dashboard/business/booth"
                    className="inline-flex items-center gap-1.5 text-slate-600 hover:text-orange-600 text-xs font-bold transition-colors"
                >
                    <ArrowLeft className="w-3.5 h-3.5" /> Back to My Booth
                </Link>
                <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-orange-700 text-[10px] font-extrabold uppercase tracking-wider whitespace-nowrap shrink-0">
                        <Eye className="w-3 h-3" /> Live Exhibitor Preview
                    </span>
                    <Link
                        href="/dashboard/business/booth"
                        className="inline-flex items-center gap-1 px-3 py-1 bg-slate-900 text-white rounded-lg text-[11px] font-bold hover:bg-orange-600 transition-colors whitespace-nowrap shrink-0"
                    >
                        <Edit3 className="w-3 h-3" /> Edit Booth
                    </Link>
                </div>
            </div>

            {(boothResource.error || productsResource.error || linksResource.error || eventsResource.error || sessionsResource.error) && (
                <div className="bg-white rounded-xl border border-red-100 px-4 py-3 text-xs font-medium text-red-600">
                    {boothResource.error || productsResource.error || linksResource.error || eventsResource.error || sessionsResource.error}
                </div>
            )}

            <ResourceState loading={boothResource.loading} error={boothResource.error} empty={!booth} emptyText="No booth assigned">
                <div className="relative rounded-2xl overflow-hidden bg-slate-900 shadow-md">
                    <div className="h-36 sm:h-48 relative">
                        {boothImage(booth?.banner, booth?.name || "Booth banner", "object-cover opacity-55")}
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/40 to-transparent" />
                    </div>
                    <div className="p-4 sm:p-5 -mt-12 relative z-10 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                            <div className="w-11 h-11 sm:w-14 sm:h-14 bg-orange-600 rounded-xl shadow-md flex items-center justify-center border-2 border-white text-white font-extrabold text-sm sm:text-base shrink-0">
                                {initials(recordText(booth ?? {}, ["name"], "EX"))}
                            </div>
                            <div className="min-w-0">
                                <div className="text-[10px] font-bold uppercase tracking-wider text-orange-400 truncate">
                                    {recordText(booth ?? {}, ["category"], "Exhibitor")} • {recordText(booth ?? {}, ["location"], "Location TBC")}
                                </div>
                                <h1 className="text-sm sm:text-base lg:text-lg font-extrabold text-white uppercase tracking-tight truncate">
                                    {recordText(booth ?? {}, ["name"], "No booth name recorded")}
                                </h1>
                                <p className="text-[11px] text-slate-300 truncate">{recordText(booth ?? {}, ["tagline"], "No tagline provided")}</p>
                            </div>
                        </div>
                        <Link
                            href="/dashboard/business/products"
                            className="bg-orange-600 text-white px-3.5 py-1.5 rounded-xl font-bold text-[11px] hover:bg-orange-700 transition-all shadow-xs w-fit shrink-0"
                        >
                            Manage Products
                        </Link>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
                    <div className="lg:col-span-2 space-y-4">
                        <div
                            onClick={() => setIsPlayingVideo(true)}
                            className="bg-slate-900 rounded-2xl aspect-video relative overflow-hidden group cursor-pointer shadow-sm"
                        >
                            <Image
                                src="/main_stage_banner.png"
                                alt="Booth Live Product Demo"
                                fill
                                className="object-cover opacity-55 group-hover:scale-105 transition-transform duration-700"
                            />
                            <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center">
                                <div className="w-12 h-12 rounded-full bg-white/20 backdrop-blur-md flex items-center justify-center text-white border border-white/30 group-hover:scale-110 group-hover:bg-orange-600 transition-all mb-2.5">
                                    <Play className="w-5 h-5 fill-white ml-0.5" />
                                </div>
                                <h3 className="text-white font-extrabold text-xs sm:text-sm uppercase tracking-wider">Booth Live Product Demo</h3>
                                <p className="text-slate-300 text-[11px] max-w-sm mt-0.5">Preview how attendees experience your live demonstration stream.</p>
                            </div>
                        </div>

                        <div className="flex gap-5 sm:gap-7 border-b border-slate-200 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">
                            {[
                                { id: "products", label: "Products & Offers" },
                                { id: "about", label: "About Exhibitor" },
                                { id: "services", label: "B2B Services" },
                            ].map((tab) => (
                                <button
                                    key={tab.id}
                                    type="button"
                                    onClick={() => setActiveTab(tab.id)}
                                    className={`pb-2.5 text-xs font-bold uppercase tracking-wider transition-all relative whitespace-nowrap shrink-0 ${
                                        activeTab === tab.id ? "text-orange-600" : "text-slate-400 hover:text-slate-900"
                                    }`}
                                >
                                    {tab.label}
                                    {activeTab === tab.id && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-orange-600 rounded-t-full" />}
                                </button>
                            ))}
                        </div>

                        {activeTab === "products" && (
                            <div className="space-y-3">
                                <div className="flex items-center justify-between text-[11px] text-slate-500 px-0.5">
                                    <span className="font-semibold text-slate-700">Official Product Showcase</span>
                                    <span className="inline-flex items-center gap-1 text-emerald-600 font-bold text-[10px]">
                                        <ShoppingBag className="w-3 h-3" /> Live from API
                                    </span>
                                </div>
                                <ResourceState loading={productsResource.loading} error={productsResource.error} empty={products.length === 0} emptyText="No products recorded">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
                                        {products.map((product) => (
                                            <div key={product.id} className="bg-white rounded-2xl p-3.5 sm:p-4 border border-slate-200/80 shadow-xs hover:shadow-md transition-all flex flex-col justify-between group">
                                                <div>
                                                    <div className="h-36 rounded-xl bg-slate-100 relative mb-3 overflow-hidden">
                                                        {product.image.startsWith("http") ? (
                                                            <img src={product.image} alt={product.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                                                        ) : (
                                                            <Image src={product.image} alt={product.name} fill className="object-cover group-hover:scale-105 transition-transform duration-500" />
                                                        )}
                                                    </div>
                                                    <div className="flex justify-between items-start gap-2 mb-1">
                                                        <h4 className="font-bold text-xs sm:text-sm text-slate-900">{product.name}</h4>
                                                        <span className="text-xs sm:text-sm font-extrabold text-orange-600 shrink-0">£{product.price}</span>
                                                    </div>
                                                    <p className="text-slate-500 text-[11px] leading-relaxed mb-3 line-clamp-2">{product.description}</p>
                                                </div>
                                                {product.mcomUrl ? (
                                                    <a
                                                        href={product.mcomUrl}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="w-full bg-orange-600 text-white py-2 rounded-xl font-bold text-xs hover:bg-orange-700 transition-all flex items-center justify-center gap-1.5 shadow-xs"
                                                    >
                                                        {product.buttonLabel || "Buy Now"} <ExternalLink className="w-3.5 h-3.5" />
                                                    </a>
                                                ) : (
                                                    <div className="w-full py-2 text-center text-[11px] font-bold text-slate-400 border border-slate-200 rounded-xl">
                                                        No checkout link
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                </ResourceState>
                            </div>
                        )}

                        {activeTab === "about" && (
                            <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/80 shadow-xs space-y-3">
                                <h3 className="text-xs sm:text-sm font-bold text-slate-900 uppercase tracking-wider">
                                    About {recordText(booth ?? {}, ["name"], "this exhibitor")}
                                </h3>
                                <p className="text-slate-600 leading-relaxed text-xs sm:text-sm">
                                    {recordText(booth ?? {}, ["description"], "No description provided.")}
                                </p>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-slate-100">
                                    <div>
                                        <div className="text-[10px] font-bold text-slate-400 uppercase">Category</div>
                                        <div className="text-sm font-extrabold text-slate-900">{recordText(booth ?? {}, ["category"], "Not provided")}</div>
                                    </div>
                                    <div>
                                        <div className="text-[10px] font-bold text-slate-400 uppercase">Website</div>
                                        <div className="text-sm font-extrabold text-slate-900 truncate">{recordText(booth ?? {}, ["website"], "Not provided")}</div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {activeTab === "services" && (
                            <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/80 shadow-xs divide-y divide-slate-100">
                                <div className="text-xs text-slate-500">{recordText(booth ?? {}, ["description"], "No services recorded")}</div>
                            </div>
                        )}
                    </div>

                    <div className="space-y-4">
                        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs space-y-3">
                            <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider">Booth Representative</h4>
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-full bg-orange-50 flex items-center justify-center font-bold text-orange-600 text-xs shrink-0">
                                    {initials(recordText(booth ?? {}, ["contactName", "name"], "EX"))}
                                </div>
                                <div className="min-w-0">
                                    <div className="font-bold text-slate-900 text-xs sm:text-sm truncate">
                                        {recordText(booth ?? {}, ["contactName"], "Not provided")}
                                    </div>
                                    <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                                        {recordText(booth ?? {}, ["contactTitle"], "Exhibitor Owner")}
                                    </div>
                                </div>
                            </div>
                            <div className="space-y-2 pt-2 border-t border-slate-100 text-[11px] text-slate-500">
                                <div className="flex items-center gap-2 truncate">
                                    <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                    <span className="truncate">{recordText(booth ?? {}, ["publicEmail", "email"], "Not provided")}</span>
                                </div>
                                <div className="flex items-center gap-2 truncate">
                                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                    <span className="truncate">{recordText(booth ?? {}, ["location"], "Not provided")}</span>
                                </div>
                            </div>
                        </div>

                        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
                            <button
                                type="button"
                                onClick={() => setScheduleExpanded((current) => !current)}
                                className="w-full p-4 flex items-center justify-between gap-2 text-left hover:bg-slate-50/60 transition-colors"
                                aria-expanded={scheduleExpanded}
                            >
                                <div className="flex items-center gap-2 min-w-0">
                                    <Calendar className="w-4 h-4 text-orange-600 shrink-0" />
                                    <div>
                                        <h4 className="font-bold text-xs sm:text-sm text-slate-900">Booth Live Sessions</h4>
                                        <p className="text-[11px] text-slate-500">{sessions.length} scheduled</p>
                                    </div>
                                </div>
                                <ChevronDown className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${scheduleExpanded ? "rotate-180 text-orange-600" : ""}`} />
                            </button>
                            {scheduleExpanded && (
                                <div className="px-4 pb-4 pt-2 border-t border-slate-100 space-y-2.5 text-xs">
                                    <ResourceState loading={sessionsResource.loading} error={sessionsResource.error} empty={sessions.length === 0} emptyText="No sessions scheduled">
                                        <div className="divide-y divide-slate-100">
                                            {sessions.map((session) => (
                                                <div key={session.id} className="py-2.5 space-y-0.5">
                                                    <p className="font-bold text-slate-900">{recordText(session, ["title"], "Session")}</p>
                                                    <p className="text-[11px] text-slate-500">{recordText(session, ["time"], "Time TBC")} • {recordText(session, ["hall"], "Hall TBC")}</p>
                                                </div>
                                            ))}
                                        </div>
                                    </ResourceState>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </ResourceState>

            {isPlayingVideo && (
                <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-slate-900 rounded-2xl aspect-video w-full max-w-4xl relative overflow-hidden border border-slate-800 flex items-center justify-center">
                        <button
                            type="button"
                            onClick={() => setIsPlayingVideo(false)}
                            className="absolute top-3 right-3 z-20 w-8 h-8 rounded-full bg-slate-950/75 hover:bg-slate-950 text-white flex items-center justify-center border border-white/20"
                            aria-label="Close video stream"
                        >
                            <X className="w-4 h-4" />
                        </button>
                        <p className="text-xs font-bold text-slate-300">No live stream recorded</p>
                    </div>
                </div>
            )}
        </div>
    );
}
