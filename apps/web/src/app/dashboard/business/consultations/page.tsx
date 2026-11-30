"use client";

import React, { useState } from "react";
import {
    CalendarCheck,
    CheckCircle2,
    XCircle,
    Clock,
    Video,
    User,
    Search,
    AlertTriangle,
    ExternalLink,
} from "lucide-react";
import Modal from "@/app/component/Modal";
import type { PlatformItem } from "@/lib/api";
import { usePlatformResource } from "@/lib/usePlatformResource";
import ResourceState, { recordText } from "../_components/resource-state";

type ConsultationStatus = "pending" | "confirmed" | "declined";

const STATUS_STYLE: Record<ConsultationStatus, { label: string; badge: string }> = {
    pending: { label: "Pending", badge: "bg-white text-amber-600 border-amber-200" },
    confirmed: { label: "Confirmed", badge: "bg-white text-emerald-600 border-emerald-200" },
    declined: { label: "Declined", badge: "bg-white text-slate-600 border-slate-200" },
};

interface Booking {
    id: string;
    customerName: string;
    customerEmail: string;
    topic: string;
    slot: string;
    status: ConsultationStatus;
    requestedAt: string;
    decidedAt?: string;
    responseNote?: string;
    meetingLink?: string;
}

function normalizeStatus(value: string): ConsultationStatus {
    if (value === "confirmed" || value === "CONFIRMED") return "confirmed";
    if (value === "declined" || value === "DECLINED") return "declined";
    return "pending";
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

export default function BusinessConsultationsPage() {
    const bookingsResource = usePlatformResource<PlatformItem>("consultation_booking");
    const [statusFilter, setStatusFilter] = useState<"all" | ConsultationStatus>("all");
    const [searchTerm, setSearchTerm] = useState("");
    const [decisionTarget, setDecisionTarget] = useState<{ booking: Booking; decision: "confirmed" | "declined" } | null>(null);
    const [responseNote, setResponseNote] = useState("");
    const [meetingLink, setMeetingLink] = useState("");
    const [actionError, setActionError] = useState<string | null>(null);
    const [isSaving, setIsSaving] = useState(false);

    const bookings: Booking[] = (bookingsResource.data ?? []).map((item) => ({
        id: item.id,
        customerName: recordText(item, ["customerName", "name"], "Attendee"),
        customerEmail: recordText(item, ["customerEmail", "email"], ""),
        topic: recordText(item, ["topic", "subject"], "Consultation request"),
        slot: recordText(item, ["slot", "time"], "Time TBC"),
        status: normalizeStatus(recordText(item, ["status"], "pending")),
        requestedAt: formatTime(recordText(item, ["requestedAt"], item.createdAt)),
        decidedAt: recordText(item, ["decidedAt"], "") ? formatTime(recordText(item, ["decidedAt"], "")) : undefined,
        responseNote: recordText(item, ["responseNote"], ""),
        meetingLink: recordText(item, ["meetingLink"], ""),
    }));

    const filtered = bookings.filter((booking) => {
        const query = searchTerm.toLowerCase();
        const matchesStatus = statusFilter === "all" || booking.status === statusFilter;
        const matchesQuery =
            !query ||
            booking.customerName.toLowerCase().includes(query) ||
            booking.topic.toLowerCase().includes(query) ||
            booking.slot.toLowerCase().includes(query) ||
            booking.id.toLowerCase().includes(query);
        return matchesStatus && matchesQuery;
    });

    const pendingCount = bookings.filter((booking) => booking.status === "pending").length;
    const confirmedCount = bookings.filter((booking) => booking.status === "confirmed").length;

    const openDecisionModal = (booking: Booking, decision: "confirmed" | "declined") => {
        setDecisionTarget({ booking, decision });
        setResponseNote("");
        setMeetingLink(booking.meetingLink || (decision === "confirmed" ? `https://meet.247gbs.com/booth/${booking.id.toLowerCase()}` : ""));
        setActionError(null);
    };

    const handleConfirmDecision = async () => {
        if (!decisionTarget) return;
        setIsSaving(true);
        setActionError(null);
        try {
            await bookingsResource.update(decisionTarget.booking.id, {
                status: decisionTarget.decision,
                responseNote,
                meetingLink: decisionTarget.decision === "confirmed" ? meetingLink : "",
                decidedAt: new Date().toISOString(),
            });
            setDecisionTarget(null);
        } catch (err) {
            setActionError(err instanceof Error ? err.message : "Unable to update consultation");
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="space-y-5 pb-12">
            <div className="pb-3 border-b border-slate-200/80">
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-orange-600 mb-1">
                    <CalendarCheck className="w-4 h-4" /> 1-on-1 Booth Appointments
                </div>
                <h1 className="text-sm sm:text-base lg:text-lg font-extrabold text-slate-900 tracking-tight uppercase">Booth Consultations</h1>
                <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5">
                    Review and confirm 1-on-1 consultation requests booked by attendees from your virtual booth.
                </p>
            </div>

            {(bookingsResource.error || actionError) && (
                <div className="bg-white rounded-xl border border-red-100 px-4 py-3 text-xs font-medium text-red-600">
                    {actionError || bookingsResource.error}
                </div>
            )}

            <div className="grid grid-cols-3 gap-3 sm:gap-4">
                {[
                    { label: "Total Requests", value: bookings.length, color: "text-slate-900" },
                    { label: "Pending", value: pendingCount, color: "text-amber-600" },
                    { label: "Confirmed", value: confirmedCount, color: "text-emerald-600" },
                ].map((stat) => (
                    <div key={stat.label} className="bg-white rounded-xl border border-slate-200 p-3.5 sm:p-4">
                        <p className="text-[11px] sm:text-xs font-semibold text-slate-500">{stat.label}</p>
                        <p className={`text-xl sm:text-2xl font-black mt-1 ${stat.color}`}>{stat.value}</p>
                    </div>
                ))}
            </div>

            <div className="flex flex-col sm:flex-row gap-3 justify-between">
                <div className="relative flex-1 max-w-md">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                        type="text"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        placeholder="Search attendee, slot, or topic..."
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm focus:outline-none focus:border-orange-500"
                    />
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                    {(["all", "pending", "confirmed", "declined"] as const).map((status) => (
                        <button
                            key={status}
                            type="button"
                            onClick={() => setStatusFilter(status)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize transition-colors ${
                                statusFilter === status ? "bg-slate-900 text-white" : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
                            }`}
                        >
                            {status}
                        </button>
                    ))}
                </div>
            </div>

            <div className="space-y-3">
                <ResourceState loading={bookingsResource.loading} error={bookingsResource.error} empty={filtered.length === 0} emptyText="No consultation requests">
                    {filtered.map((booking) => {
                        const style = STATUS_STYLE[booking.status];
                        return (
                            <div key={booking.id} className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                                <div className="space-y-1.5 min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="text-[11px] font-mono font-bold text-slate-400">{booking.id}</span>
                                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${style.badge}`}>
                                            <Clock className="w-3 h-3" /> {booking.slot}
                                        </span>
                                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${style.badge}`}>
                                            {style.label}
                                        </span>
                                        <span className="text-[11px] text-slate-400">• {booking.requestedAt}</span>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
                                        <h3 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-1.5">
                                            <User className="w-4 h-4 text-slate-400 shrink-0" /> {booking.customerName}
                                        </h3>
                                        <span className="text-xs text-slate-500">{booking.customerEmail}</span>
                                    </div>
                                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-3xl">{booking.topic}</p>
                                    {booking.status !== "pending" && (
                                        <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] font-semibold text-slate-500">
                                            <span>Decision recorded{booking.decidedAt ? ` (${booking.decidedAt})` : ""}</span>
                                            {booking.responseNote ? <span>— &ldquo;{booking.responseNote}&rdquo;</span> : null}
                                        </div>
                                    )}
                                </div>
                                <div className="flex flex-wrap items-center gap-2 shrink-0">
                                    {booking.status === "pending" && (
                                        <>
                                            <button
                                                type="button"
                                                onClick={() => openDecisionModal(booking, "confirmed")}
                                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 text-xs font-bold"
                                            >
                                                <CheckCircle2 className="w-3.5 h-3.5" /> Confirm
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => openDecisionModal(booking, "declined")}
                                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 text-slate-600 hover:border-red-200 hover:text-red-600 text-xs font-bold"
                                            >
                                                <XCircle className="w-3.5 h-3.5" /> Decline
                                            </button>
                                        </>
                                    )}
                                    {booking.status === "confirmed" && booking.meetingLink && (
                                        <a
                                            href={booking.meetingLink}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-bold"
                                        >
                                            <Video className="w-3.5 h-3.5" /> Join Room <ExternalLink className="w-3 h-3" />
                                        </a>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </ResourceState>
            </div>

            <Modal isOpen={!!decisionTarget} onClose={() => setDecisionTarget(null)} title={decisionTarget?.decision === "confirmed" ? "Confirm Consultation" : "Decline Consultation"}>
                <div className="space-y-4">
                    {actionError && <p className="text-xs font-bold text-red-600">{actionError}</p>}
                    <div className="flex items-start gap-2 text-xs text-slate-600">
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                        <span>This will update {decisionTarget?.booking.customerName}&apos;s booking.</span>
                    </div>
                    {decisionTarget?.decision === "confirmed" && (
                        <div className="space-y-1">
                            <label className="text-xs font-bold text-slate-700">Video Meeting Link</label>
                            <input
                                type="url"
                                value={meetingLink}
                                onChange={(e) => setMeetingLink(e.target.value)}
                                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs focus:outline-none focus:border-orange-500"
                            />
                        </div>
                    )}
                    <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-700">Note</label>
                        <textarea
                            rows={3}
                            value={responseNote}
                            onChange={(e) => setResponseNote(e.target.value)}
                            className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs focus:outline-none focus:border-orange-500"
                        />
                    </div>
                    <div className="flex justify-end gap-2">
                        <button type="button" onClick={() => setDecisionTarget(null)} className="px-3.5 py-2 border border-slate-200 rounded-lg text-xs font-bold text-slate-600">
                            Cancel
                        </button>
                        <button
                            type="button"
                            onClick={() => void handleConfirmDecision()}
                            disabled={isSaving}
                            className="px-4 py-2 bg-orange-600 text-white rounded-lg text-xs font-bold uppercase tracking-wider hover:bg-orange-700 disabled:opacity-60 whitespace-nowrap shrink-0"
                        >
                            {isSaving ? "Saving..." : "Save"}
                        </button>
                    </div>
                </div>
            </Modal>
        </div>
    );
}
