"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
    ArrowLeft,
    Users,
    Ticket,
    TrendingUp,
    QrCode,
    Share2,
    CheckCircle2,
} from "lucide-react";
import { useApiResource } from "@/lib/useApiResource";
import ResourceState, { recordText } from "../../_components/resource-state";

interface EventTicket {
    id: string;
    price: number | string;
    scanned: boolean;
    createdAt: string;
    tier?: { name?: string } | null;
    user?: { name?: string; email?: string } | null;
}

interface BusinessEventDetail {
    id: string;
    name: string;
    description?: string | null;
    status: string;
    startDate: string;
    endDate: string;
    location?: string | null;
    type?: string;
    category?: string;
    capacity?: number;
    tickets?: EventTicket[];
}

export default function ManageSingleEventPage() {
    const params = useParams();
    const eventId = params?.id ? String(params.id) : "";
    const eventResource = useApiResource<BusinessEventDetail>(
        eventId ? `/dashboard/business/events/${encodeURIComponent(eventId)}` : null,
    );
    const [copied, setCopied] = useState(false);

    const event = eventResource.data;
    const tickets = event?.tickets ?? [];
    const revenue = tickets.reduce((sum, ticket) => sum + (Number(ticket.price) || 0), 0);
    const checkedIn = tickets.filter((ticket) => ticket.scanned).length;

    const handleCopyLink = async () => {
        const url = `${window.location.origin}/events/${encodeURIComponent(event?.type || "business-led")}`;
        try {
            await navigator.clipboard.writeText(url);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 2000);
        } catch {
            setCopied(false);
        }
    };

    return (
        <div className="space-y-5 pb-12">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-slate-200/80">
                <div>
                    <Link
                        href="/dashboard/business/events"
                        className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-500 hover:text-orange-600 uppercase tracking-wider mb-1 transition-colors"
                    >
                        <ArrowLeft className="w-3.5 h-3.5" /> Back to My Events
                    </Link>
                    <h1 className="text-sm sm:text-base lg:text-lg font-extrabold text-slate-900 tracking-tight uppercase">
                        {event ? event.name : "Event Details"}
                    </h1>
                    <p className="text-[11px] sm:text-xs text-slate-500 font-medium mt-0.5">
                        {event
                            ? `${new Date(event.startDate).toLocaleDateString("en-GB")} • ${event.location || "Venue TBD"} • ${event.status}`
                            : "Loading event details"}
                    </p>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        onClick={() => void handleCopyLink()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 text-slate-700 rounded-lg text-[11px] font-bold uppercase tracking-wider hover:border-orange-500 hover:text-orange-600 transition-all whitespace-nowrap shrink-0"
                    >
                        <Share2 className="w-3.5 h-3.5" /> {copied ? "Copied" : "Share"}
                    </button>
                    <Link
                        href="/dashboard/business/verification"
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-orange-600 text-white rounded-lg text-[11px] font-bold uppercase tracking-wider hover:bg-orange-700 transition-all whitespace-nowrap shrink-0"
                    >
                        <QrCode className="w-3.5 h-3.5" /> Verify Passes
                    </Link>
                </div>
            </div>

            {eventResource.error && (
                <div className="bg-white rounded-xl border border-red-100 px-4 py-3 text-xs font-medium text-red-600">
                    {eventResource.error}
                </div>
            )}

            {event && (
                <>
                    <div>
                        <div className="flex lg:grid lg:grid-cols-4 gap-2.5 sm:gap-4 overflow-x-auto no-scrollbar snap-x snap-mandatory -mx-4 px-4 sm:mx-0 sm:px-0 pb-1">
                            {[
                                { label: "Passes Issued", value: String(tickets.length), sub: "Registered attendees", icon: Users, color: "text-blue-600" },
                                { label: "Checked In", value: String(checkedIn), sub: "Scanned passes", icon: CheckCircle2, color: "text-emerald-600" },
                                { label: "Ticket Revenue", value: `£${revenue.toLocaleString()}`, sub: "From issued tickets", icon: TrendingUp, color: "text-orange-600" },
                                { label: "Capacity", value: String(event.capacity ?? 0), sub: "Event capacity", icon: Ticket, color: "text-purple-600" },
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
                                    <p className="text-base sm:text-xl font-extrabold text-slate-900 tracking-tight">{stat.value}</p>
                                    <p className="text-[10px] text-slate-500 font-medium mt-0.5 truncate">{stat.sub}</p>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm divide-y divide-slate-100">
                        <div className="p-3.5 sm:p-4 flex items-center justify-between gap-2">
                            <div>
                                <h2 className="text-xs sm:text-sm font-bold text-slate-900 uppercase tracking-wider">
                                    Registered Attendees &amp; Pass Holders
                                </h2>
                                <p className="text-[11px] text-slate-500">
                                    Live attendee check-in status and ticket tier breakdown.
                                </p>
                            </div>
                            <Link
                                href="/dashboard/business/events/tickets"
                                className="text-[11px] font-bold text-orange-600 hover:underline whitespace-nowrap shrink-0"
                            >
                                Manage Templates →
                            </Link>
                        </div>

                        <ResourceState
                            loading={eventResource.loading}
                            error={eventResource.error}
                            empty={tickets.length === 0}
                            emptyText="No attendees recorded"
                        >
                            {tickets.map((ticket) => (
                                <div key={ticket.id} className="p-3.5 sm:p-4 hover:bg-slate-50/70 transition-colors space-y-1">
                                    <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider">
                                        <div className="flex items-center gap-1.5 truncate">
                                            <span className="text-orange-600">{recordText(ticket.tier ?? {}, ["name"], "General")}</span>
                                            <span className="text-slate-300">•</span>
                                            <span className="text-slate-400">
                                                {new Date(ticket.createdAt).toLocaleString("en-GB")}
                                            </span>
                                        </div>
                                        <span className={ticket.scanned ? "text-emerald-600" : "text-blue-600"}>
                                            {ticket.scanned ? "Checked In" : "Registered"}
                                        </span>
                                    </div>
                                    <p className="text-xs sm:text-sm font-bold text-slate-900">
                                        {recordText(ticket.user ?? {}, ["name"], "Attendee")}
                                    </p>
                                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                                        <span>{recordText(ticket.user ?? {}, ["email"], "—")}</span>
                                        <span className="font-extrabold text-slate-900">£{Number(ticket.price).toFixed(2)}</span>
                                    </div>
                                </div>
                            ))}
                        </ResourceState>
                    </div>
                </>
            )}
        </div>
    );
}
