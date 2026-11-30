"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Search, Calendar, ArrowRight, MessageSquare,  X } from "lucide-react";
import B2BChatbot from "@/app/component/B2BChatbot";
import { useApiResource } from "@/lib/useApiResource";
import ResourceState, { recordText } from "../_components/resource-state";

interface MarketplaceEvent {
    id: string;
    name: string;
    description?: string;
    organizer?: string;
    category?: string;
    type?: string;
    startDate: string;
    endDate?: string;
    location?: string;
    status?: string;
    fullImage?: string;
    benefits?: string[] | string;
    _count?: { tickets?: number };
}

const FALLBACK_IMAGE = "/main_stage_banner.png";

function formatDate(value: string) {
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return "Date TBC";
    return parsed.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function benefitsList(value: MarketplaceEvent["benefits"]) {
    if (Array.isArray(value)) return value.filter((item) => typeof item === "string");
    if (typeof value === "string" && value.trim()) return value.split(",").map((item) => item.trim());
    return [];
}

export default function BusinessMarketplacePage() {
    const eventsResource = useApiResource<MarketplaceEvent[]>("/marketplace/events");
    const categoriesResource = useApiResource<string[]>("/marketplace/categories");
    const [searchTerm, setSearchTerm] = useState("");
    const [activeCategory, setActiveCategory] = useState("All");
    const [selectedEvent, setSelectedEvent] = useState<MarketplaceEvent | null>(null);
    const [detailId, setDetailId] = useState<string | null>(null);
    const [isChatOpen, setIsChatOpen] = useState(false);
    const detailResource = useApiResource<MarketplaceEvent>(detailId ? `/marketplace/events/${encodeURIComponent(detailId)}` : null, detailId ?? undefined);

    const events = eventsResource.data ?? [];
    const categories = ["All", ...(categoriesResource.data ?? [])];
    const filteredEvents = events.filter((event) => {
        const query = searchTerm.toLowerCase();
        const matchesSearch =
            !query ||
            recordText(event, ["name"], "").toLowerCase().includes(query) ||
            recordText(event, ["description"], "").toLowerCase().includes(query) ||
            recordText(event, ["organizer"], "").toLowerCase().includes(query);
        const matchesCategory = activeCategory === "All" || event.category === activeCategory;
        return matchesSearch && matchesCategory;
    });

    const handleInquire = (event: MarketplaceEvent) => {
        setSelectedEvent(event);
        setIsChatOpen(true);
    };

    return (
        <div className="max-w-7xl mx-auto space-y-4 sm:space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2.5">
                <div>
                    <h1 className="text-sm sm:text-base lg:text-lg font-extrabold text-slate-900 tracking-tight uppercase">
                        Event Discovery Center
                    </h1>
                    <p className="text-[11px] sm:text-xs text-slate-500 font-medium">
                        Explore seasonal exhibitions across the platform and apply to exhibit your booth.
                    </p>
                </div>
                <Link
                    href="/dashboard/business/events/create"
                    className="px-3.5 py-2 bg-orange-600 text-white rounded-xl font-bold text-xs hover:bg-orange-700 transition-all shadow-xs w-fit shrink-0 whitespace-nowrap"
                >
                    Host Event
                </Link>
            </div>

            {(eventsResource.error || categoriesResource.error || detailResource.error) && (
                <div className="bg-white rounded-xl border border-red-100 px-4 py-3 text-xs font-medium text-red-600">
                    {eventsResource.error || categoriesResource.error || detailResource.error}
                </div>
            )}

            <div className="flex flex-col md:flex-row gap-2.5">
                <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-3.5 h-3.5" />
                    <input
                        type="text"
                        placeholder="Search events, industries, or organizers..."
                        className="w-full pl-8 pr-7 py-2 bg-white border border-slate-200/80 rounded-xl focus:outline-none focus:border-orange-500 text-xs font-medium text-slate-900 shadow-xs"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                    {searchTerm && (
                        <button
                            type="button"
                            onClick={() => setSearchTerm("")}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                            aria-label="Clear search"
                        >
                            <X className="w-3.5 h-3.5" />
                        </button>
                    )}
                </div>
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 pb-0.5">
                    {categories.map((category) => (
                        <button
                            key={category}
                            type="button"
                            onClick={() => setActiveCategory(category)}
                            className={`px-3.5 py-1.5 rounded-xl font-bold whitespace-nowrap transition-all text-[11px] shrink-0 ${
                                activeCategory === category
                                    ? "bg-orange-600 text-white shadow-xs"
                                    : "bg-white text-slate-600 border border-slate-200/80 hover:border-orange-200 hover:text-orange-600"
                            }`}
                        >
                            {category}
                        </button>
                    ))}
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-5">
                <ResourceState
                    loading={eventsResource.loading}
                    error={eventsResource.error}
                    empty={filteredEvents.length === 0}
                    emptyText="No events available"
                >
                    {filteredEvents.map((event) => {
                        const benefits = benefitsList(event.benefits);
                        return (
                            <div
                                key={event.id}
                                className="bg-white rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md transition-all group overflow-hidden flex flex-col justify-between"
                            >
                                <div>
                                    <div className="relative h-36 sm:h-40 w-full bg-slate-200 overflow-hidden">
                                        {event.fullImage?.startsWith("http") ? (
                                            <img src={event.fullImage} alt={event.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                                        ) : (
                                            <Image src={event.fullImage || FALLBACK_IMAGE} alt={event.name} fill className="object-cover group-hover:scale-105 transition-transform duration-500" />
                                        )}
                                        <div className="absolute bottom-2.5 left-3 bg-slate-950/75 text-white px-2.5 py-0.5 rounded-lg text-[10px] font-bold flex items-center gap-1">
                                            <Calendar className="w-3 h-3 text-orange-400" />
                                            <span>{formatDate(event.startDate)}</span>
                                        </div>
                                    </div>
                                    <div className="p-3.5 sm:p-4 space-y-2">
                                        <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider">
                                            <div className="flex items-center gap-1.5 min-w-0 truncate">
                                                <span className="text-orange-600 truncate">{recordText(event, ["organizer"], "Organizer")}</span>
                                                <span className="text-slate-300">•</span>
                                                <span className="text-slate-500 shrink-0">{recordText(event, ["category"], "Event")}</span>
                                            </div>
                                            <span className="text-emerald-600 shrink-0">{recordText(event, ["location"], "Online")}</span>
                                        </div>
                                        <h3 className="text-xs sm:text-sm font-bold text-slate-900 leading-snug group-hover:text-orange-600 transition-colors">
                                            {recordText(event, ["name"], "Untitled event")}
                                        </h3>
                                        <p className="text-slate-500 text-[11px] leading-relaxed line-clamp-2">
                                            {recordText(event, ["description"], "")}
                                        </p>
                                        <div className="text-[10px] font-semibold text-slate-500 pt-1 truncate">
                                            {benefits.slice(0, 2).join(" • ")}
                                        </div>
                                    </div>
                                </div>
                                <div className="px-3.5 pb-3.5 sm:px-4 sm:pb-4 pt-2.5 border-t border-slate-100 flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => handleInquire(event)}
                                        className="flex-1 bg-slate-900 text-white py-2 rounded-xl font-bold text-xs hover:bg-orange-600 transition-all flex items-center justify-center gap-1.5"
                                    >
                                        <MessageSquare className="w-3.5 h-3.5" /> Inquire
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setDetailId(event.id)}
                                        className="p-2 bg-white text-orange-600 border border-slate-200 rounded-xl hover:bg-orange-600 hover:text-white transition-all"
                                        aria-label="View event details"
                                    >
                                        <ArrowRight className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </ResourceState>
            </div>

            {detailId && (
                <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl w-full max-w-lg border border-slate-200 shadow-2xl overflow-hidden max-h-[85vh] flex flex-col">
                        <div className="px-4 py-3 sm:px-5 sm:py-3.5 border-b border-slate-100 flex items-center justify-between gap-2">
                            <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-900 truncate">Event Details</h3>
                            <button
                                type="button"
                                onClick={() => setDetailId(null)}
                                className="w-7 h-7 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center shrink-0"
                                aria-label="Close modal"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
                            <ResourceState loading={detailResource.loading} error={detailResource.error} empty={!detailResource.data} emptyText="No event details available">
                                <div className="space-y-1">
                                    <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold uppercase tracking-wider">
                                        <span className="text-orange-600">{recordText(detailResource.data, ["organizer"], "Organizer")}</span>
                                        <span className="text-slate-300">•</span>
                                        <span className="text-slate-500">{recordText(detailResource.data, ["category"], "Event")}</span>
                                        <span className="text-slate-300">•</span>
                                        <span className="text-emerald-600">{formatDate(recordText(detailResource.data, ["startDate"], ""))}</span>
                                    </div>
                                    <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
                                        {recordText(detailResource.data, ["name"], "Untitled event")}
                                    </h2>
                                </div>
                                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                                    {recordText(detailResource.data, ["description"], "")}
                                </p>
                                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100 text-[11px] text-slate-500">
                                    <span>Location: <strong className="text-slate-700">{recordText(detailResource.data, ["location"], "Not provided")}</strong></span>
                                    <span>Tickets: <strong className="text-slate-700">{detailResource.data?._count?.tickets ?? 0}</strong></span>
                                </div>
                                {benefitsList(detailResource.data?.benefits).length > 0 && (
                                    <div className="space-y-1.5 pt-2 border-t border-slate-100">
                                        <h4 className="text-[10px] font-black uppercase tracking-wider text-slate-400">Exhibitor Benefits</h4>
                                        <ul className="space-y-1.5 text-xs text-slate-700 font-medium">
                                            {benefitsList(detailResource.data?.benefits).map((benefit, index) => (
                                                <li key={index} className="flex items-start gap-2">
                                                    <span className="text-orange-600 font-black">•</span>
                                                    <span>{benefit}</span>
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                )}
                                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-3 border-t border-slate-100">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (detailResource.data) handleInquire(detailResource.data);
                                            setDetailId(null);
                                        }}
                                        className="flex-1 bg-slate-900 text-white py-2.5 px-4 rounded-xl font-bold text-xs hover:bg-orange-600 transition-all flex items-center justify-center gap-1.5"
                                    >
                                        <MessageSquare className="w-3.5 h-3.5" /> Inquire
                                    </button>
                                    <Link
                                        href="/dashboard/business/events/create"
                                        onClick={() => setDetailId(null)}
                                        className="flex-1 bg-orange-600 text-white py-2.5 px-4 rounded-xl font-bold text-xs hover:bg-orange-700 transition-all flex items-center justify-center gap-1.5"
                                    >
                                        Host Similar <ArrowRight className="w-3.5 h-3.5" />
                                    </Link>
                                </div>
                            </ResourceState>
                        </div>
                    </div>
                </div>
            )}

            {selectedEvent && (
                <B2BChatbot
                    isOpen={isChatOpen}
                    onClose={() => setIsChatOpen(false)}
                    eventName={recordText(selectedEvent, ["name"], "Event")}
                    organizer={recordText(selectedEvent, ["organizer"], "Organizer")}
                />
            )}
        </div>
    );
}
