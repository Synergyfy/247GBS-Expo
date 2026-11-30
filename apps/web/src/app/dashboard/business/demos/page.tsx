"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import {
    Video,
    Calendar,
    MessageSquare,
    Play,
    Plus,
    ChevronDown,
    Send,
} from "lucide-react";
import Modal from "@/app/component/Modal";
import { api, type PlatformItem } from "@/lib/api";
import { useApiResource } from "@/lib/useApiResource";
import { usePlatformResource } from "@/lib/usePlatformResource";
import ResourceState, { recordText } from "../_components/resource-state";

interface EventsResponse {
    events: Array<{ id: string; name?: string }>;
}

interface DemoSession {
    id: string;
    title: string;
    time: string;
    hall: string;
    speaker?: { name?: string; role?: string } | null;
}

interface ChatMessage {
    id: string;
    sessionId: string;
    user: string;
    role: string;
    message: string;
    time: string;
}

function formatTime(value: string) {
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return value || "Unknown";
    return parsed.toLocaleString("en-GB", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
    });
}

export default function LiveDemosPage() {
    const eventsResource = useApiResource<EventsResponse>("/dashboard/business/events");
    const eventId = eventsResource.data?.events?.[0]?.id || "";
    const sessionsResource = useApiResource<DemoSession[]>(
        eventId ? `/dashboard/business/events/${encodeURIComponent(eventId)}/sessions` : null,
        eventId,
    );
    const chatResource = usePlatformResource<PlatformItem>("live_chat_message");
    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [activeBroadcast, setActiveBroadcast] = useState<DemoSession | null>(null);
    const [sessionTitle, setSessionTitle] = useState("");
    const [sessionDate, setSessionDate] = useState("");
    const [hall, setHall] = useState("");
    const [showStreamGuide, setShowStreamGuide] = useState(false);
    const [hostMessage, setHostMessage] = useState("");
    const [actionError, setActionError] = useState<string | null>(null);
    const [isSaving, setIsSaving] = useState(false);
    const hostInputRef = useRef<HTMLInputElement>(null);

    const sessions = sessionsResource.data ?? [];
    const messages: ChatMessage[] = (chatResource.data ?? []).map((item) => ({
        id: item.id,
        sessionId: recordText(item, ["sessionId"], ""),
        user: recordText(item, ["user"], "Attendee"),
        role: recordText(item, ["role"], "attendee"),
        message: recordText(item, ["message"], ""),
        time: formatTime(recordText(item, ["time"], item.createdAt)),
    }));
    const activeMessages = messages.filter((message) => !activeBroadcast || message.sessionId === activeBroadcast.id);

    const handleCreateDemo = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!sessionTitle.trim() || !eventId) return;
        setIsSaving(true);
        setActionError(null);
        try {
            await api.post(`/dashboard/business/events/${encodeURIComponent(eventId)}/sessions`, {
                title: sessionTitle.trim(),
                time: sessionDate.trim(),
                hall: hall.trim(),
            });
            await sessionsResource.reload();
            setSessionTitle("");
            setSessionDate("");
            setHall("");
            setIsCreateOpen(false);
        } catch (err) {
            setActionError(err instanceof Error ? err.message : "Unable to schedule demo");
        } finally {
            setIsSaving(false);
        }
    };

    const handleSendHostReply = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!hostMessage.trim() || !activeBroadcast) return;
        setIsSaving(true);
        setActionError(null);
        try {
            await chatResource.create({
                sessionId: activeBroadcast.id,
                user: "Host",
                role: "business",
                message: hostMessage.trim(),
                time: new Date().toISOString(),
            });
            setHostMessage("");
        } catch (err) {
            setActionError(err instanceof Error ? err.message : "Unable to send reply");
        } finally {
            setIsSaving(false);
        }
    };

    const handleMention = (userName: string) => {
        setHostMessage((prev) => `@${userName} ${prev.replace(/^@[^ ]+\s*/, "")}`);
        hostInputRef.current?.focus();
    };

    return (
        <div className="space-y-5 pb-12">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-slate-200/80">
                <div>
                    <h1 className="text-sm sm:text-base lg:text-lg font-extrabold text-slate-900 tracking-tight uppercase">
                        Live Booth Demos & Stage Streams
                    </h1>
                    <p className="text-[11px] sm:text-xs text-slate-500 font-medium mt-0.5">
                        Schedule event sessions, open the studio, and reply to live attendee chat.
                    </p>
                </div>
                <button
                    type="button"
                    onClick={() => setIsCreateOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-orange-600 text-white rounded-lg text-[11px] font-bold uppercase tracking-wider hover:bg-orange-700 transition-all shadow-sm whitespace-nowrap shrink-0"
                >
                    <Plus className="w-3.5 h-3.5" /> Schedule Demo
                </button>
            </div>

            {(eventsResource.error || sessionsResource.error || chatResource.error || actionError) && (
                <div className="bg-white rounded-xl border border-red-100 px-4 py-3 text-xs font-medium text-red-600">
                    {actionError || eventsResource.error || sessionsResource.error || chatResource.error}
                </div>
            )}

            <div className="flex lg:grid lg:grid-cols-3 gap-2.5 sm:gap-4 overflow-x-auto no-scrollbar snap-x snap-mandatory -mx-4 px-4 sm:mx-0 sm:px-0 pb-1">
                {[
                    { label: "Scheduled Demos", value: sessions.length, icon: Video, color: "text-orange-600" },
                    { label: "Chat Messages", value: messages.length, icon: MessageSquare, color: "text-emerald-600" },
                    { label: "Linked Events", value: eventsResource.data?.events?.length || 0, icon: Calendar, color: "text-blue-600" },
                ].map((stat) => (
                    <div key={stat.label} className="w-[42%] min-w-[144px] sm:w-[190px] lg:w-auto shrink-0 snap-start bg-white p-3.5 sm:p-4 rounded-xl border border-slate-200/80 shadow-sm">
                        <div className="flex items-center justify-between gap-1.5 mb-1">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 truncate">{stat.label}</span>
                            <stat.icon className={`w-3.5 h-3.5 shrink-0 ${stat.color}`} />
                        </div>
                        <p className="text-base sm:text-xl font-extrabold text-slate-900 tracking-tight">{stat.value}</p>
                    </div>
                ))}
            </div>

            <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm divide-y divide-slate-100">
                <div className="p-3.5 sm:p-4 flex items-center justify-between">
                    <h2 className="text-xs sm:text-sm font-bold text-slate-900 uppercase tracking-wider">Demo Broadcast Schedule</h2>
                    <span className="text-[11px] font-bold text-slate-400">{sessions.length} sessions</span>
                </div>

                <ResourceState loading={sessionsResource.loading} error={sessionsResource.error} empty={sessions.length === 0} emptyText="No demos scheduled">
                    {sessions.map((item) => (
                        <div key={item.id} className="p-3.5 sm:p-4 hover:bg-slate-50/70 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex flex-wrap items-center justify-between sm:justify-start gap-2 text-[10px] font-bold uppercase tracking-wider">
                                    <div className="flex items-center gap-1.5 truncate">
                                        <span className="text-slate-900 font-extrabold">{item.id}</span>
                                        <span className="text-slate-300">•</span>
                                        <span className="text-orange-600">{item.time || "Time TBC"}</span>
                                        <span className="text-slate-300">•</span>
                                        <span className="text-slate-400">{item.hall || "Hall TBC"}</span>
                                    </div>
                                    <span className="shrink-0 text-blue-600">Scheduled</span>
                                </div>
                                <p className="text-xs sm:text-sm font-bold text-slate-900 truncate">{item.title}</p>
                                <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                                    <span>Speaker: <strong className="text-slate-900">{item.speaker?.name || "Not assigned"}</strong></span>
                                    <span className="text-slate-300">•</span>
                                    <span>{messages.filter((message) => message.sessionId === item.id).length} chat messages</span>
                                </div>
                            </div>
                            <div className="flex items-center justify-end gap-2 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100 shrink-0">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setActiveBroadcast(item);
                                        setActionError(null);
                                    }}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-900 text-white rounded-lg text-[11px] font-bold uppercase tracking-wider hover:bg-orange-600 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                                >
                                    <Play className="w-3.5 h-3.5" /> Open Studio
                                </button>
                                <Link
                                    href={`/dashboard/business/demos/${encodeURIComponent(item.id)}`}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 border border-slate-200 text-slate-600 rounded-lg text-[11px] font-bold uppercase tracking-wider hover:border-orange-200 hover:text-orange-600 transition-colors whitespace-nowrap shrink-0"
                                >
                                    <Video className="w-3.5 h-3.5" /> Studio
                                </Link>
                            </div>
                        </div>
                    ))}
                </ResourceState>
            </div>

            <div className="bg-slate-900 text-white rounded-xl overflow-hidden border border-slate-800">
                <button type="button" onClick={() => setShowStreamGuide(!showStreamGuide)} className="w-full p-3.5 sm:p-4 flex items-center justify-between text-left">
                    <div>
                        <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wider">Live Stream Setup Guide</h3>
                        <p className="text-[11px] text-slate-400">Schedule real event sessions and manage attendee chat from the business studio.</p>
                    </div>
                    <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${showStreamGuide ? "rotate-180 text-orange-600" : ""}`} />
                </button>
                {showStreamGuide && (
                    <div className="px-3.5 pb-4 sm:px-4 pt-2 border-t border-slate-800 text-xs text-slate-300 space-y-1.5">
                        <p>• Demo sessions come from your event schedule.</p>
                        <p>• Host replies are saved to the live chat platform collection and synced across your business pages.</p>
                    </div>
                )}
            </div>

            <Modal isOpen={isCreateOpen} onClose={() => setIsCreateOpen(false)} title="Schedule Live Product Showcase">
                <form onSubmit={handleCreateDemo} className="space-y-4">
                    {actionError && <p className="text-xs font-bold text-red-600">{actionError}</p>}
                    <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">Demo Session Title</label>
                        <input
                            type="text"
                            required
                            value={sessionTitle}
                            onChange={(e) => setSessionTitle(e.target.value)}
                            placeholder="Demo session title"
                            className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-orange-500"
                        />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                            <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">Virtual Hall</label>
                            <input
                                type="text"
                                value={hall}
                                onChange={(e) => setHall(e.target.value)}
                                placeholder="Main Stage"
                                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-orange-500"
                            />
                        </div>
                        <div className="space-y-1">
                            <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">Date & Time</label>
                            <input
                                type="text"
                                value={sessionDate}
                                onChange={(e) => setSessionDate(e.target.value)}
                                placeholder="10:00 AM"
                                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-orange-500"
                            />
                        </div>
                    </div>
                    <div className="flex justify-end gap-2 pt-2">
                        <button type="button" onClick={() => setIsCreateOpen(false)} className="px-3.5 py-2 border border-slate-200 rounded-lg text-xs font-bold text-slate-600">
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isSaving || !eventId}
                            className="px-4 py-2 bg-orange-600 text-white rounded-lg text-xs font-bold uppercase tracking-wider hover:bg-orange-700 disabled:opacity-60 whitespace-nowrap shrink-0"
                        >
                            {isSaving ? "Saving..." : "Schedule Demo"}
                        </button>
                    </div>
                </form>
            </Modal>

            <Modal
                isOpen={!!activeBroadcast}
                onClose={() => setActiveBroadcast(null)}
                title={activeBroadcast ? `Live Studio • ${activeBroadcast.id}` : "Live Studio"}
                maxWidth="4xl"
            >
                {activeBroadcast && (
                    <div className="space-y-4">
                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                            <div className="lg:col-span-7 space-y-2.5">
                                <div className="aspect-video rounded-xl bg-slate-900 overflow-hidden relative border border-slate-800 flex items-center justify-center">
                                    <p className="text-xs font-bold text-slate-300">No live stream recorded</p>
                                </div>
                                <div className="space-y-0.5">
                                    <h4 className="text-xs sm:text-sm font-bold text-slate-900">{activeBroadcast.title}</h4>
                                    <p className="text-[11px] text-slate-500">
                                        {activeBroadcast.hall || "Hall TBC"} • {activeBroadcast.time || "Time TBC"}
                                    </p>
                                </div>
                            </div>
                            <div className="lg:col-span-5 flex flex-col h-[300px] lg:h-[340px] rounded-xl border border-slate-200/80 bg-slate-50 overflow-hidden">
                                <div className="px-3 py-2.5 bg-white border-b border-slate-100 flex items-center justify-between">
                                    <span className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                                        <MessageSquare className="w-3.5 h-3.5 text-orange-600" />
                                        <span>Live Event Chat ({activeMessages.length})</span>
                                    </span>
                                    <span className="text-[10px] font-bold text-slate-400">Platform Chat</span>
                                </div>
                                <div className="flex-1 overflow-y-auto p-3 space-y-2.5 custom-scrollbar">
                                    <ResourceState loading={chatResource.loading} error={chatResource.error} empty={activeMessages.length === 0} emptyText="No chat messages">
                                        {activeMessages.map((msg) => (
                                            <div key={msg.id} className="bg-white p-2.5 rounded-xl border border-slate-200/60 space-y-1">
                                                <div className="flex items-center justify-between gap-2 text-[10px]">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleMention(msg.user)}
                                                        className="font-bold text-slate-900 hover:text-orange-600 inline-flex items-center gap-1 cursor-pointer"
                                                    >
                                                        <span>{msg.user}</span>
                                                        {msg.role === "business" && (
                                                            <span className="px-1.5 py-0.5 rounded bg-orange-100 text-orange-700 text-[9px] font-black uppercase">Host</span>
                                                        )}
                                                    </button>
                                                    <span className="text-slate-400">{msg.time}</span>
                                                </div>
                                                <p className="text-[11px] text-slate-600 leading-relaxed">{msg.message}</p>
                                            </div>
                                        ))}
                                    </ResourceState>
                                </div>
                                <form onSubmit={handleSendHostReply} className="p-2.5 bg-white border-t border-slate-100 flex items-center gap-1.5">
                                    <input
                                        ref={hostInputRef}
                                        type="text"
                                        value={hostMessage}
                                        onChange={(e) => setHostMessage(e.target.value)}
                                        placeholder="Reply to attendees as Host..."
                                        className="flex-1 min-w-0 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:outline-none focus:border-orange-500"
                                    />
                                    <button
                                        type="submit"
                                        disabled={isSaving}
                                        className="p-2 rounded-lg bg-orange-600 hover:bg-orange-700 text-white transition-colors cursor-pointer shrink-0 disabled:opacity-60"
                                        aria-label="Send host reply"
                                    >
                                        <Send className="w-3.5 h-3.5" />
                                    </button>
                                </form>
                            </div>
                        </div>
                        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                            <button type="button" onClick={() => setActiveBroadcast(null)} className="px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-bold hover:bg-red-700 cursor-pointer">
                                End Broadcast
                            </button>
                        </div>
                    </div>
                )}
            </Modal>
        </div>
    );
}
