"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
    Calendar,
    Plus,
    Users,
    Ticket,
    TrendingUp,
    ArrowUpRight,
    Settings,
    QrCode,
    ChevronDown,
    Building2,
    UserPlus,
} from "lucide-react";
import Modal from "@/app/component/Modal";
import type { PlatformItem } from "@/lib/api";
import { useApiResource } from "@/lib/useApiResource";
import { usePlatformResource } from "@/lib/usePlatformResource";
import { recordText } from "../_components/resource-state";

interface BusinessEventItem {
    id: string;
    title: string;
    type: string;
    date: string;
    status: string;
    pipelineStep?: number;
    ticketsSold?: number;
    capacity?: number;
    revenue?: string;
    location?: string;
}

interface BusinessEventsResponse {
    events: BusinessEventItem[];
    stats?: {
        totalTicketsSold?: number;
        totalUniqueAttendees?: number;
        totalRevenue?: string;
    };
}

interface EventWithPartners extends BusinessEventItem {
    category: string;
    approvalStage: string;
    registrations: number;
    priceRange: string;
    partners: { name: string; role: string; status: string }[];
}

const PIPELINE_STAGES = ["Draft", "Submitted", "Review", "Approved", "Published", "Completed"];

export default function BusinessEventsPage() {
    const eventsResource = useApiResource<BusinessEventsResponse>("/dashboard/business/events");
    const invitesResource = usePlatformResource<PlatformItem>("event_partner_invite");
    const partnersResource = usePlatformResource<PlatformItem>("business_partner");
    const [activeFilter, setActiveFilter] = useState("all");
    const [showPipelineInfo, setShowPipelineInfo] = useState(false);
    const [inviteModalEvent, setInviteModalEvent] = useState<EventWithPartners | null>(null);
    const [partnerOrg, setPartnerOrg] = useState("");
    const [partnerRole, setPartnerRole] = useState("");
    const [actionError, setActionError] = useState<string | null>(null);
    const [isSaving, setIsSaving] = useState(false);

    const invites = invitesResource.data ?? [];
    const events: EventWithPartners[] = (eventsResource.data?.events ?? []).map((event) => ({
        ...event,
        category: recordText(event, ["type"], "Expo"),
        approvalStage: PIPELINE_STAGES[Math.max(0, (event.pipelineStep ?? 1) - 1)] || "Draft",
        registrations: event.ticketsSold ?? 0,
        priceRange: recordText(event, ["priceRange"], "—"),
        partners: invites
            .filter((item) => recordText(item, ["eventId"], "") === event.id)
            .map((item) => ({
                name: recordText(item, ["name"], "Partner"),
                role: recordText(item, ["role"], "Co-Host"),
                status: recordText(item, ["status"], "Pending Acceptance"),
            })),
    }));

    const handleSendPartnerInvite = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!inviteModalEvent || !partnerOrg || !partnerRole) return;

        setIsSaving(true);
        setActionError(null);
        try {
            await invitesResource.create({
                eventId: inviteModalEvent.id,
                partnerId: partnerOrg,
                name: recordText(
                    partnersResource.data?.find((item) => item.id === partnerOrg) ?? {},
                    ["name"],
                    partnerOrg,
                ),
                role: partnerRole,
                status: "Pending Acceptance",
            });
            setInviteModalEvent(null);
            setPartnerOrg("");
        } catch (err) {
            setActionError(err instanceof Error ? err.message : "Unable to send invitation");
        } finally {
            setIsSaving(false);
        }
    };

    const filteredEvents = events.filter((e) => {
        if (activeFilter === "all") return true;
        return e.status.toLowerCase().includes(activeFilter.toLowerCase());
    });

    const getStatusColor = (status: string) => {
        if (status === "Published") return "text-emerald-600";
        if (status === "Pending Approval") return "text-orange-600";
        return "text-slate-500";
    };

    return (
        <div className="space-y-5 pb-12">
            {/* Compact Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-slate-200/80">
                <div>
                    <h1 className="text-sm sm:text-base lg:text-lg font-extrabold text-slate-900 tracking-tight uppercase">
                        My Events & Sessions
                    </h1>
                    <p className="text-[11px] sm:text-xs text-slate-500 font-medium mt-0.5">
                        Host custom booth events, manage Admin-capped ticket templates, and track approvals.
                    </p>
                </div>

                <div className="flex items-center gap-2 w-fit self-start sm:self-auto">
                    <Link
                        href="/dashboard/business/events/tickets"
                        className="px-3 py-1.5 bg-white border border-slate-200 text-slate-700 rounded-lg text-[11px] font-bold uppercase tracking-wider hover:border-orange-500 hover:text-orange-600 transition-all"
                    >
                        Ticket Tiers & Caps
                    </Link>
                    <Link
                        href="/dashboard/business/events/create"
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-orange-600 text-white rounded-lg text-[11px] font-bold uppercase tracking-wider hover:bg-orange-700 transition-all shadow-sm"
                    >
                        <Plus className="w-3.5 h-3.5" /> Create Event
                    </Link>
                </div>
            </div>

            {/* Horizontal-Scroll KPI Strip */}
            <div>
                <div className="flex lg:grid lg:grid-cols-4 gap-2.5 sm:gap-4 overflow-x-auto no-scrollbar snap-x snap-mandatory -mx-4 px-4 sm:mx-0 sm:px-0 pb-1">
                    {[
                        { label: "Hosted Events", value: String(events.length), sub: `${events.filter((e) => e.status === "Published").length} published`, icon: Calendar, color: "text-orange-600" },
                        { label: "Total Registrations", value: String(eventsResource.data?.stats?.totalTicketsSold ?? 0), sub: `${eventsResource.data?.stats?.totalUniqueAttendees ?? 0} unique attendees`, icon: Users, color: "text-blue-600" },
                        { label: "Ticket Revenue", value: eventsResource.data?.stats?.totalRevenue ?? "£0", sub: "From ticket sales", icon: TrendingUp, color: "text-emerald-600" },
                        { label: "Reward Passes", value: String(events.reduce((sum, event) => sum + event.registrations, 0)), sub: "Issued across events", icon: Ticket, color: "text-purple-600" },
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
                                {stat.value}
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

            {/* Filter Tabs & Quick Sub-Navigation */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 pb-1 sm:pb-0">
                    {[
                        { id: "all", label: `All Events (${events.length})` },
                        { id: "published", label: `Published (${events.filter((e) => e.status === "Published").length})` },
                        { id: "pending", label: `Pending Review (${events.filter((e) => e.status === "Pending Approval").length})` },
                        { id: "draft", label: `Drafts (${events.filter((e) => e.status === "Draft").length})` },
                    ].map((tab) => (
                        <button
                            key={tab.id}
                            onClick={() => setActiveFilter(tab.id)}
                            className={`px-3 py-1.5 rounded-lg text-[11px] font-bold uppercase tracking-wider whitespace-nowrap shrink-0 transition-all ${
                                activeFilter === tab.id
                                    ? "bg-orange-600 text-white shadow-sm"
                                    : "bg-white border border-slate-200 text-slate-600 hover:border-slate-300"
                            }`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>

                <div className="flex items-center gap-2 text-[11px] font-bold">
                    <Link
                        href="/dashboard/business/verification"
                        className="inline-flex items-center gap-1 text-slate-600 hover:text-orange-600"
                    >
                        <QrCode className="w-3.5 h-3.5" /> Verify Passes
                    </Link>
                    <span className="text-slate-300">•</span>
                    <Link
                        href="/dashboard/business/events/configuration"
                        className="inline-flex items-center gap-1 text-slate-600 hover:text-orange-600"
                    >
                        <Settings className="w-3.5 h-3.5" /> Event Rules
                    </Link>
                </div>
            </div>

            {actionError && (
                <div className="bg-white rounded-xl border border-red-100 px-4 py-3 text-xs font-medium text-red-600">
                    {actionError}
                </div>
            )}
            {(eventsResource.error || invitesResource.error) && (
                <div className="bg-white rounded-xl border border-red-100 px-4 py-3 text-xs font-medium text-red-600">
                    {eventsResource.error || invitesResource.error}
                </div>
            )}

            {/* Clean 3-Line Event Cards */}
            <div className="space-y-3">
                {eventsResource.loading && events.length === 0 && (
                    <div className="bg-white p-8 text-center text-xs text-slate-500 rounded-xl border border-slate-200/80 shadow-sm">Loading...</div>
                )}
                {!eventsResource.loading && filteredEvents.length === 0 && (
                    <div className="bg-white p-8 text-center text-xs text-slate-500 rounded-xl border border-slate-200/80 shadow-sm">
                        No events recorded
                    </div>
                )}
                {filteredEvents.map((event) => (
                    <div
                        key={event.id}
                        className="bg-white p-3.5 sm:p-4 rounded-xl border border-slate-200/80 shadow-sm hover:border-orange-300 transition-all space-y-2.5"
                    >
                        {/* Line 1: Metadata & Colored Text Status */}
                        <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider">
                            <div className="flex items-center gap-1.5 min-w-0 truncate">
                                <span className="text-orange-600">{event.date}</span>
                                <span className="text-slate-300">•</span>
                                <span className="text-slate-600">{event.type}</span>
                                <span className="text-slate-300">•</span>
                                <span className="text-slate-400 truncate">{event.category}</span>
                            </div>
                            <span className={`shrink-0 ${getStatusColor(event.status)}`}>{event.status}</span>
                        </div>

                        {/* Line 2: Event Title & Approval Stage */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                            <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 tracking-tight">
                                {event.title}
                            </h3>
                            <span className="text-[11px] font-semibold text-slate-500">
                                Stage: <strong className="text-slate-700">{event.approvalStage}</strong>
                            </span>
                        </div>

                        {/* Co-Host / Partner Businesses Badges (Storyline §4.4) */}
                        {event.partners && event.partners.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1.5 pt-1">
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                                    Co-Hosts & Partners:
                                </span>
                                {event.partners.map((p, idx) => (
                                    <span
                                        key={idx}
                                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold ${
                                            p.status === "Accepted"
                                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                                : "bg-amber-50 text-amber-700 border border-amber-200"
                                        }`}
                                    >
                                        <Building2 className="w-3 h-3" />
                                        <span>{p.name}</span>
                                        <span className="text-[9px] opacity-75">({p.role} • {p.status})</span>
                                    </span>
                                ))}
                            </div>
                        )}

                        {/* Line 3: Metrics + Compact Action Buttons */}
                        <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600">
                                <span>
                                    Passes: <strong className="text-slate-900">{event.registrations}/{event.capacity}</strong>
                                </span>
                                <span className="text-slate-300">•</span>
                                <span>
                                    Sales: <strong className="text-emerald-600">{event.revenue}</strong>
                                </span>
                                <span className="text-slate-300">•</span>
                                <span className="text-slate-500">{event.priceRange}</span>
                            </div>

                            <div className="flex items-center justify-end gap-2 shrink-0">
                                <button
                                    type="button"
                                    onClick={() => setInviteModalEvent(event)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-[11px] font-bold text-slate-700 hover:border-orange-500 hover:text-orange-600 transition-colors cursor-pointer"
                                    title="Invite Co-Hosting Business Partner"
                                >
                                    <UserPlus className="w-3.5 h-3.5" />
                                    <span>Invite Partner</span>
                                </button>
                                <Link
                                    href="/dashboard/business/events/tickets"
                                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-[11px] font-bold text-slate-700 hover:border-orange-500 hover:text-orange-600 transition-colors"
                                >
                                    Tickets
                                </Link>
                                <Link
                                    href={`/dashboard/business/events/${event.id}`}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-[11px] font-bold uppercase tracking-wider hover:bg-orange-600 transition-colors"
                                >
                                    Manage <ArrowUpRight className="w-3.5 h-3.5" />
                                </Link>
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            {/* Collapsible Admin Approval & Ticket Cap Rules */}
            <div className="bg-slate-900 text-white rounded-xl overflow-hidden border border-slate-800">
                <button
                    onClick={() => setShowPipelineInfo(!showPipelineInfo)}
                    className="w-full p-3.5 sm:p-4 flex items-center justify-between text-left"
                >
                    <div className="min-w-0">
                        <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wider">
                            Admin Event Approval & Price Cap Policy
                        </h3>
                        <p className="text-[11px] text-slate-400 truncate">
                            All exhibitor events use Admin-approved ticket templates so pricing never exceeds season caps.
                        </p>
                    </div>
                    <ChevronDown
                        className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                            showPipelineInfo ? "rotate-180" : ""
                        }`}
                    />
                </button>
                {showPipelineInfo && (
                    <div className="px-3.5 pb-4 sm:px-4 pt-2 border-t border-slate-800 text-xs text-slate-300 space-y-1.5">
                        <p>
                            • <strong className="text-white">Step 1 (Template Selection):</strong> Select from Admin-configured General, VIP, or MCOM Reward ticket templates.
                        </p>
                        <p>
                            • <strong className="text-white">Step 2 (Admin Moderation):</strong> Events are reviewed by Super Admin to ensure schedule and ticket caps align with the active Season Expo.
                        </p>
                    </div>
                )}
            </div>

            {/* In-Event Partner Invitation Modal (Storyline §4.4) */}
            <Modal
                isOpen={!!inviteModalEvent}
                onClose={() => setInviteModalEvent(null)}
                title={`Invite Partner to "${inviteModalEvent?.title}"`}
            >
                <form onSubmit={handleSendPartnerInvite} className="space-y-4 pt-2">
                    <p className="text-xs text-slate-500 leading-relaxed">
                        Send an invitation to another registered business in the Expo network to co-host, demo products, or bundle promotions in this session.
                    </p>

                    <div>
                        <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1 block">
                            Select Business
                        </label>
                        <select
                            required
                            value={partnerOrg}
                            onChange={(e) => setPartnerOrg(e.target.value)}
                            className="w-full bg-slate-50 border border-slate-200 px-3 py-2 rounded-xl text-xs font-medium outline-none focus:border-orange-500"
                        >
                            <option value="">{partnersResource.loading ? "Loading businesses..." : "No businesses available"}</option>
                            {(partnersResource.data ?? []).map((partner) => (
                                <option key={partner.id} value={partner.id}>
                                    {recordText(partner, ["name"], "Business")}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1 block">
                            Partner Role / Contribution
                        </label>
                        <select
                            required
                            value={partnerRole}
                            onChange={(e) => setPartnerRole(e.target.value)}
                            className="w-full bg-slate-50 border border-slate-200 px-3 py-2 rounded-xl text-xs font-medium outline-none focus:border-orange-500"
                        >
                            <option value="">Select role</option>
                            <option value="Co-Host & Logistics Sponsor">Co-Host & Logistics Sponsor</option>
                            <option value="Guest Speaker / Presenter">Guest Speaker / Presenter</option>
                            <option value="Live Product Demonstration">Live Product Demonstration</option>
                            <option value="Bundle Deal Contributor">Bundle Deal Contributor</option>
                        </select>
                    </div>

                    <div className="pt-2 flex gap-2 border-t border-slate-100">
                        <button
                            type="button"
                            onClick={() => setInviteModalEvent(null)}
                            className="flex-1 py-2 border border-slate-200 rounded-xl text-slate-600 font-bold text-xs hover:bg-slate-50 cursor-pointer"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isSaving}
                            className="flex-1 bg-orange-600 hover:bg-orange-700 text-white py-2 rounded-xl font-bold text-xs shadow-xs cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
                        >
                            {isSaving ? "Sending..." : "Send"}
                        </button>
                    </div>
                </form>
            </Modal>

        </div>
    );
}
