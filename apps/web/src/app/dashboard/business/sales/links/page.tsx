"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
    Link2,
    Copy,
    CheckCircle2,
    Ticket,
    Users,
    ArrowLeft,
    Plus,
    Send,
    ExternalLink,
} from "lucide-react";
import Modal from "@/app/component/Modal";
import type { PlatformItem } from "@/lib/api";
import { usePlatformResource } from "@/lib/usePlatformResource";
import ResourceState, { asRecord, recordText } from "../../_components/resource-state";

interface SalesLink {
    id: string;
    code: string;
    title: string;
    template: string;
    allocated: number;
    claimed: number;
    status: string;
    revenue: string;
}

export default function SalesAndTicketAssignmentLinksPage() {
    const linksResource = usePlatformResource<PlatformItem>("sales_invite_link");
    const templatesResource = usePlatformResource<PlatformItem>("ticket_template", { isPublic: true });
    const [copiedId, setCopiedId] = useState<string | null>(null);
    const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
    const [recipientEmail, setRecipientEmail] = useState("");
    const [selectedTemplate, setSelectedTemplate] = useState("");
    const [ticketQty, setTicketQty] = useState("5");
    const [actionError, setActionError] = useState<string | null>(null);
    const [isSaving, setIsSaving] = useState(false);

    const templates = (templatesResource.data ?? []).map((item) => ({
        id: item.id,
        name: recordText(item, ["name", "title"], "Admin ticket template"),
    }));
    const effectiveTemplate =
        selectedTemplate && templates.some((item) => item.name === selectedTemplate)
            ? selectedTemplate
            : (templates[0]?.name ?? "");

    const links: SalesLink[] = (linksResource.data ?? []).map((item) => {
        const record = asRecord(item);
        return {
            id: item.id,
            code: recordText(record, ["code"], item.id),
            title: recordText(record, ["title"], "Invite link"),
            template: recordText(record, ["template"], "Admin template"),
            allocated: Number(recordText(record, ["ticketQty", "allocated"], "0")) || 0,
            claimed: Number(recordText(record, ["claimed"], "0")) || 0,
            status: recordText(record, ["status"], "Active"),
            revenue: recordText(record, ["revenue"], "—"),
        };
    });

    const buildInviteUrl = (code: string) =>
        `${typeof window === "undefined" ? "" : window.location.origin}/tickets?invite=${encodeURIComponent(code)}`;

    const handleCopy = async (id: string, code: string) => {
        try {
            await navigator.clipboard.writeText(buildInviteUrl(code));
            setCopiedId(id);
            window.setTimeout(() => setCopiedId(null), 2000);
        } catch {
            setCopiedId(null);
        }
    };

    const handleAssignTickets = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!recipientEmail.trim()) return;

        setIsSaving(true);
        setActionError(null);
        try {
            await linksResource.create({
                code: `INV-${Date.now().toString(36).toUpperCase()}`,
                title: recipientEmail.trim(),
                recipient: recipientEmail.trim(),
                template: effectiveTemplate,
                ticketQty: Number(ticketQty) || 1,
                claimed: 0,
                status: "Active",
            });
            setRecipientEmail("");
            setIsAssignModalOpen(false);
        } catch (err) {
            setActionError(err instanceof Error ? err.message : "Unable to create link");
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="space-y-5 pb-12">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-slate-200/80">
                <div>
                    <Link
                        href="/dashboard/business/sales"
                        className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-500 hover:text-orange-600 uppercase tracking-wider mb-1 transition-colors"
                    >
                        <ArrowLeft className="w-3.5 h-3.5" /> Back to Sales &amp; Referral Hub
                    </Link>
                    <h1 className="text-sm sm:text-base lg:text-lg font-extrabold text-slate-900 tracking-tight uppercase">
                        Sales Links &amp; Direct Ticket Assignment
                    </h1>
                    <p className="text-[11px] sm:text-xs text-slate-500 font-medium mt-0.5">
                        Generate referral links or assign complimentary/discounted event passes directly to clients.
                    </p>
                </div>

                <button
                    onClick={() => setIsAssignModalOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-orange-600 text-white rounded-lg text-[11px] font-bold uppercase tracking-wider hover:bg-orange-700 transition-all self-start sm:self-auto whitespace-nowrap shrink-0"
                >
                    <Plus className="w-3.5 h-3.5" /> Assign
                </button>
            </div>

            {(linksResource.error || templatesResource.error || actionError) && (
                <div className="bg-white rounded-xl border border-red-100 px-4 py-3 text-xs font-medium text-red-600">
                    {actionError || linksResource.error || templatesResource.error}
                </div>
            )}

            <div>
                <div className="flex lg:grid lg:grid-cols-3 gap-2.5 sm:gap-4 overflow-x-auto no-scrollbar snap-x snap-mandatory -mx-4 px-4 sm:mx-0 sm:px-0 pb-1">
                    {[
                        { label: "Active Share Links", value: String(links.length), sub: "Generated invite links", icon: Link2, color: "text-orange-600" },
                        { label: "Passes Claimed", value: String(links.reduce((sum, link) => sum + link.claimed, 0)), sub: "Across all links", icon: Ticket, color: "text-emerald-600" },
                        { label: "Passes Allocated", value: String(links.reduce((sum, link) => sum + link.allocated, 0)), sub: "Reserved for clients", icon: Users, color: "text-blue-600" },
                    ].map((stat, i) => (
                        <div
                            key={i}
                            className="w-[42%] min-w-[144px] sm:w-[190px] lg:w-auto shrink-0 snap-start bg-white p-3.5 sm:p-4 rounded-xl border border-slate-200/80 shadow-sm"
                        >
                            <div className="flex items-center justify-between gap-1.5 mb-1">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 truncate">{stat.label}</span>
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
                    <h2 className="text-xs sm:text-sm font-bold text-slate-900 uppercase tracking-wider">
                        Active Referral &amp; Ticket Assignment Links
                    </h2>
                    <span className="text-[11px] font-bold text-slate-400 whitespace-nowrap shrink-0">{links.length} links</span>
                </div>

                <ResourceState
                    loading={linksResource.loading}
                    error={linksResource.error}
                    empty={links.length === 0}
                    emptyText="No share links recorded"
                >
                    {links.map((lnk) => (
                        <div
                            key={lnk.id}
                            className="p-3.5 sm:p-4 hover:bg-slate-50/70 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                            <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex items-center justify-between sm:justify-start gap-2 text-[10px] font-bold uppercase tracking-wider">
                                    <div className="flex items-center gap-1.5 truncate">
                                        <span className="text-slate-900 font-extrabold">{lnk.code}</span>
                                        <span className="text-slate-300">•</span>
                                        <span className="text-orange-600">{lnk.template}</span>
                                    </div>
                                    <span className="text-emerald-600 shrink-0">{lnk.status}</span>
                                </div>
                                <p className="text-xs sm:text-sm font-bold text-slate-900 truncate">{lnk.title}</p>
                                <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                                    <span className="truncate text-slate-400 font-mono text-[10px]">/tickets?invite={lnk.code}</span>
                                    <span className="text-slate-300">•</span>
                                    <span className="font-semibold text-slate-700">{lnk.allocated} passes</span>
                                    <span className="text-slate-300">•</span>
                                    <span className="font-extrabold text-emerald-600">{lnk.revenue}</span>
                                </div>
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100 shrink-0">
                                <Link
                                    href={`/tickets?invite=${encodeURIComponent(lnk.code)}`}
                                    target="_blank"
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 bg-white text-slate-700 rounded-lg text-[11px] font-bold uppercase tracking-wider hover:bg-slate-50 transition-colors"
                                >
                                    <ExternalLink className="w-3.5 h-3.5" /> Open
                                </Link>
                                <button
                                    onClick={() => void handleCopy(lnk.id, lnk.code)}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 text-white rounded-lg text-[11px] font-bold uppercase tracking-wider hover:bg-orange-600 transition-colors cursor-pointer"
                                >
                                    {copiedId === lnk.id ? (
                                        <>
                                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> Copied
                                        </>
                                    ) : (
                                        <>
                                            <Copy className="w-3.5 h-3.5" /> Copy
                                        </>
                                    )}
                                </button>
                            </div>
                        </div>
                    ))}
                </ResourceState>
            </div>

            <Modal isOpen={isAssignModalOpen} onClose={() => setIsAssignModalOpen(false)} title="Assign Tickets">
                <form onSubmit={handleAssignTickets} className="space-y-4">
                    {actionError && <p className="text-xs font-bold text-red-600">{actionError}</p>}
                    <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">Client / Partner</label>
                        <input
                            type="text"
                            required
                            value={recipientEmail}
                            onChange={(e) => setRecipientEmail(e.target.value)}
                            placeholder="Enter email or group name"
                            className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-orange-500"
                        />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                            <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">Admin Pass Template</label>
                            <select
                                value={effectiveTemplate}
                                onChange={(e) => setSelectedTemplate(e.target.value)}
                                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs text-slate-900 bg-white focus:outline-none focus:border-orange-500"
                            >
                                <option value="">{templatesResource.loading ? "Loading..." : "No templates available"}</option>
                                {templates.map((template) => (
                                    <option key={template.id} value={template.name}>{template.name}</option>
                                ))}
                            </select>
                        </div>
                        <div className="space-y-1">
                            <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">Pass Quota</label>
                            <input
                                type="number"
                                min="1"
                                max="500"
                                value={ticketQty}
                                onChange={(e) => setTicketQty(e.target.value)}
                                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs font-bold text-slate-900 focus:outline-none focus:border-orange-500"
                            />
                        </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                        <button type="button" onClick={() => setIsAssignModalOpen(false)} className="px-3.5 py-2 border border-slate-200 rounded-lg text-xs font-bold text-slate-600">
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isSaving}
                            className="inline-flex items-center gap-1.5 px-4 py-2 bg-orange-600 text-white rounded-lg text-xs font-bold uppercase tracking-wider hover:bg-orange-700 disabled:opacity-60 whitespace-nowrap shrink-0"
                        >
                            <Send className="w-3.5 h-3.5" /> {isSaving ? "Saving..." : "Create"}
                        </button>
                    </div>
                </form>
            </Modal>
        </div>
    );
}
