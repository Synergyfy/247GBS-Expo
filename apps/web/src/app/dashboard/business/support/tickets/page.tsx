"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Plus } from "lucide-react";
import Modal from "@/app/component/Modal";
import { api, type PlatformItem } from "@/lib/api";
import { useApiResource } from "@/lib/useApiResource";
import { usePlatformResource } from "@/lib/usePlatformResource";
import ResourceState, { recordText } from "../../_components/resource-state";

interface SupportSession {
    id: string;
    status: string;
    subject?: string;
    updatedAt?: string;
    createdAt?: string;
}

export default function BusinessSupportTicketsPage() {
    const chatsResource = useApiResource<SupportSession[]>("/dashboard/business/support/chat");
    const metaResource = usePlatformResource<PlatformItem>("support_ticket_meta");
    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [subject, setSubject] = useState("");
    const [category, setCategory] = useState("MCOM Mall Product Sync");
    const [priority, setPriority] = useState("Normal");
    const [actionError, setActionError] = useState<string | null>(null);
    const [isSaving, setIsSaving] = useState(false);

    const meta = metaResource.data ?? [];
    const tickets = (chatsResource.data ?? []).map((chat) => {
        const details = meta.find((item) => recordText(item, ["sessionId"], "") === chat.id);
        const rawDate = chat.updatedAt || chat.createdAt;
        return {
            id: chat.id,
            subject: chat.subject || recordText(details ?? {}, ["subject"], "Support session"),
            category: recordText(details ?? {}, ["category"], "General"),
            priority: recordText(details ?? {}, ["priority"], "Normal"),
            status: chat.status === "OPEN" ? "Open" : "Closed",
            updated: rawDate
                ? new Date(rawDate).toLocaleString("en-GB", {
                      day: "numeric",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                  })
                : "Unknown",
        };
    });

    const handleCreateTicket = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!subject.trim()) return;

        setIsSaving(true);
        setActionError(null);
        try {
            const session = await api.post<SupportSession>("/dashboard/business/support/chat", {
                subject: `[${category}] ${subject.trim()} (${priority})`,
            });
            await metaResource.create({
                sessionId: session.id,
                subject: subject.trim(),
                category,
                priority,
            });
            await chatsResource.reload();
            setSubject("");
            setIsCreateOpen(false);
        } catch (err) {
            setActionError(err instanceof Error ? err.message : "Unable to create support ticket");
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="space-y-5 pb-12">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-slate-200/80">
                <div>
                    <Link
                        href="/dashboard/business/support"
                        className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-500 hover:text-orange-600 uppercase tracking-wider mb-1 transition-colors"
                    >
                        <ArrowLeft className="w-3.5 h-3.5" /> Back to Support Center
                    </Link>
                    <h1 className="text-sm sm:text-base lg:text-lg font-extrabold text-slate-900 tracking-tight uppercase">
                        My Support Tickets
                    </h1>
                    <p className="text-[11px] sm:text-xs text-slate-500 font-medium mt-0.5">
                        Track technical inquiries and Admin template escalation requests.
                    </p>
                </div>

                <button
                    onClick={() => setIsCreateOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-orange-600 text-white rounded-lg text-[11px] font-bold uppercase tracking-wider hover:bg-orange-700 transition-all self-start sm:self-auto whitespace-nowrap shrink-0"
                >
                    <Plus className="w-3.5 h-3.5" /> New Ticket
                </button>
            </div>

            {(chatsResource.error || metaResource.error || actionError) && (
                <div className="bg-white rounded-xl border border-red-100 px-4 py-3 text-xs font-medium text-red-600">
                    {actionError || chatsResource.error || metaResource.error}
                </div>
            )}

            <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm divide-y divide-slate-100">
                <ResourceState
                    loading={chatsResource.loading}
                    error={chatsResource.error}
                    empty={tickets.length === 0}
                    emptyText="No support tickets recorded"
                >
                    {tickets.map((ticket) => (
                        <div key={ticket.id} className="p-3.5 sm:p-4 hover:bg-slate-50/70 transition-colors space-y-1">
                            <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider">
                                <div className="flex items-center gap-1.5 truncate">
                                    <span className="text-slate-900 font-extrabold">{ticket.id}</span>
                                    <span className="text-slate-300">•</span>
                                    <span className="text-orange-600">{ticket.category}</span>
                                    <span className="text-slate-300">•</span>
                                    <span className="text-slate-400">{ticket.updated}</span>
                                </div>
                                <span className={ticket.status === "Closed" ? "text-emerald-600" : "text-blue-600"}>
                                    {ticket.status}
                                </span>
                            </div>
                            <p className="text-xs sm:text-sm font-bold text-slate-900">{ticket.subject}</p>
                            <div className="flex items-center justify-between text-[11px] text-slate-500">
                                <span>Priority: <strong className="text-slate-700">{ticket.priority}</strong></span>
                                <span className="text-emerald-600 font-semibold">Support desk</span>
                            </div>
                        </div>
                    ))}
                </ResourceState>
            </div>

            <Modal isOpen={isCreateOpen} onClose={() => setIsCreateOpen(false)} title="Open Support Ticket">
                <form onSubmit={handleCreateTicket} className="space-y-4">
                    {actionError && <p className="text-xs font-bold text-red-600">{actionError}</p>}
                    <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">Subject</label>
                        <input
                            type="text"
                            required
                            value={subject}
                            onChange={(e) => setSubject(e.target.value)}
                            placeholder="Describe what you need help with..."
                            className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-orange-500"
                        />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                            <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">Topic</label>
                            <select
                                value={category}
                                onChange={(e) => setCategory(e.target.value)}
                                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs text-slate-900 bg-white focus:outline-none focus:border-orange-500"
                            >
                                <option>MCOM Mall Product Sync</option>
                                <option>CHS Branding Sync</option>
                                <option>Admin Ticket Templates</option>
                                <option>Payouts &amp; Settlement</option>
                            </select>
                        </div>
                        <div className="space-y-1">
                            <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">Priority</label>
                            <select
                                value={priority}
                                onChange={(e) => setPriority(e.target.value)}
                                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs text-slate-900 bg-white focus:outline-none focus:border-orange-500"
                            >
                                <option>Normal</option>
                                <option>High Priority</option>
                                <option>Urgent (Live Event)</option>
                            </select>
                        </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                        <button type="button" onClick={() => setIsCreateOpen(false)} className="px-3.5 py-2 border border-slate-200 rounded-lg text-xs font-bold text-slate-600">
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isSaving}
                            className="px-4 py-2 bg-orange-600 text-white rounded-lg text-xs font-bold uppercase tracking-wider hover:bg-orange-700 disabled:opacity-60 whitespace-nowrap shrink-0"
                        >
                            {isSaving ? "Submitting..." : "Submit"}
                        </button>
                    </div>
                </form>
            </Modal>
        </div>
    );
}
