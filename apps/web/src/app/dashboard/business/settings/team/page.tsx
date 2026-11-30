"use client";

import React, { useState } from "react";
import { Users, ShieldCheck, Plus, QrCode } from "lucide-react";
import Modal from "@/app/component/Modal";
import { api } from "@/lib/api";
import { useApiResource } from "@/lib/useApiResource";
import ResourceState, { recordText } from "../../_components/resource-state";
import SettingsTabs from "../../_components/settings-tabs";

interface TeamMember {
    id: string;
    name: string;
    role: string;
    zone: string;
    status: string;
    eventId?: string;
    scanners?: unknown[];
}

interface EventsResponse {
    events: Array<{ id: string }>;
}

export default function BusinessTeamSettingsPage() {
    const teamResource = useApiResource<TeamMember[]>("/dashboard/business/settings/team");
    const eventsResource = useApiResource<EventsResponse>("/dashboard/business/events");
    const [isInviteOpen, setIsInviteOpen] = useState(false);
    const [deleteTarget, setDeleteTarget] = useState<TeamMember | null>(null);
    const [inviteName, setInviteName] = useState("");
    const [inviteRole, setInviteRole] = useState("Booth Specialist");
    const [inviteZone, setInviteZone] = useState("Main Hall");
    const [actionError, setActionError] = useState<string | null>(null);
    const [isSaving, setIsSaving] = useState(false);

    const members = teamResource.data ?? [];
    const roleCount = (role: string) => members.filter((member) => member.role === role).length;

    const handleInvite = async (e: React.FormEvent) => {
        e.preventDefault();
        const eventId = eventsResource.data?.events?.[0]?.id;
        if (!eventId) {
            setActionError("Create an event before assigning booth staff");
            return;
        }

        setIsSaving(true);
        setActionError(null);
        try {
            await api.post(`/dashboard/business/operations/staff?eventId=${encodeURIComponent(eventId)}`, {
                name: inviteName.trim(),
                role: inviteRole,
                zone: inviteZone,
                status: "ACTIVE",
            });
            await teamResource.reload();
            setInviteName("");
            setIsInviteOpen(false);
        } catch (err) {
            setActionError(err instanceof Error ? err.message : "Unable to invite staff member");
        } finally {
            setIsSaving(false);
        }
    };

    const handleDelete = async () => {
        if (!deleteTarget) return;
        setIsSaving(true);
        setActionError(null);
        try {
            await api.delete(`/dashboard/business/settings/team/${encodeURIComponent(deleteTarget.id)}`);
            await teamResource.reload();
            setDeleteTarget(null);
        } catch (err) {
            setActionError(err instanceof Error ? err.message : "Unable to remove staff member");
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="space-y-5 pb-12">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-slate-200/80">
                <div>
                    <h1 className="text-sm sm:text-base lg:text-lg font-extrabold text-slate-900 tracking-tight uppercase">
                        Team &amp; Booth Staff Permissions
                    </h1>
                    <p className="text-[11px] sm:text-xs text-slate-500 font-medium mt-0.5">
                        Manage booth specialists, CHS live chat reps, and event pass verifiers.
                    </p>
                </div>

                <button
                    type="button"
                    onClick={() => setIsInviteOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-orange-600 text-white rounded-lg text-[11px] font-bold uppercase tracking-wider hover:bg-orange-700 transition-all self-start sm:self-auto whitespace-nowrap shrink-0"
                >
                    <Plus className="w-3.5 h-3.5" /> Invite
                </button>
            </div>

            <SettingsTabs />

            {(teamResource.error || eventsResource.error || actionError) && (
                <div className="bg-white rounded-xl border border-red-100 px-4 py-3 text-xs font-medium text-red-600">
                    {actionError || teamResource.error || eventsResource.error}
                </div>
            )}

            <div>
                <div className="flex lg:grid lg:grid-cols-3 gap-2.5 sm:gap-4 overflow-x-auto no-scrollbar snap-x snap-mandatory -mx-4 px-4 sm:mx-0 sm:px-0 pb-1">
                    {[
                        { label: "Exhibitor Owners", value: `${roleCount("Exhibitor Owner")} Seats`, sub: "Full financial & CHS control", icon: ShieldCheck, color: "text-orange-600" },
                        { label: "Booth Specialists", value: `${roleCount("Booth Specialist")} Seats`, sub: "Live chat & MCOM catalog", icon: Users, color: "text-blue-600" },
                        { label: "Pass Verifiers", value: `${roleCount("Pass Verifier")} Seats`, sub: "Ticket QR scanning only", icon: QrCode, color: "text-emerald-600" },
                    ].map((stat, i) => (
                        <div key={i} className="w-[42%] min-w-[144px] sm:w-[190px] lg:w-auto shrink-0 snap-start bg-white p-3.5 sm:p-4 rounded-xl border border-slate-200/80 shadow-sm">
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
                <ResourceState loading={teamResource.loading} error={teamResource.error} empty={members.length === 0} emptyText="No staff members recorded">
                    {members.map((member) => (
                        <div key={member.id} className="p-3.5 sm:p-4 hover:bg-slate-50/70 transition-colors space-y-1">
                            <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider">
                                <div className="flex items-center gap-1.5 truncate">
                                    <span className="text-orange-600">{recordText(member, ["role"], "Staff")}</span>
                                    <span className="text-slate-300">•</span>
                                    <span className="text-slate-500">{recordText(member, ["zone"], "No zone")}</span>
                                </div>
                                <span className={member.status === "ACTIVE" ? "text-emerald-600" : "text-amber-600"}>
                                    {member.status || "Unknown"}
                                </span>
                            </div>
                            <p className="text-xs sm:text-sm font-bold text-slate-900">{recordText(member, ["name"], "Unnamed staff")}</p>
                            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                                <span>{member.scanners?.length || 0} scanner(s)</span>
                                <button
                                    type="button"
                                    onClick={() => setDeleteTarget(member)}
                                    className="text-red-600 font-bold uppercase tracking-wider hover:text-red-700"
                                >
                                    Remove
                                </button>
                            </div>
                        </div>
                    ))}
                </ResourceState>
            </div>

            <Modal isOpen={isInviteOpen} onClose={() => setIsInviteOpen(false)} title="Invite Booth Staff">
                <form onSubmit={handleInvite} className="space-y-4">
                    {actionError && <p className="text-xs font-bold text-red-600">{actionError}</p>}
                    <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">Full Name</label>
                        <input
                            type="text"
                            required
                            value={inviteName}
                            onChange={(e) => setInviteName(e.target.value)}
                            placeholder="Full name"
                            className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-orange-500"
                        />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                            <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">Assigned Role</label>
                            <select
                                value={inviteRole}
                                onChange={(e) => setInviteRole(e.target.value)}
                                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs text-slate-900 bg-white focus:outline-none focus:border-orange-500"
                            >
                                <option>Booth Specialist</option>
                                <option>Pass Verifier</option>
                                <option>Exhibitor Owner</option>
                            </select>
                        </div>
                        <div className="space-y-1">
                            <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">Assigned Zone</label>
                            <select
                                value={inviteZone}
                                onChange={(e) => setInviteZone(e.target.value)}
                                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs text-slate-900 bg-white focus:outline-none focus:border-orange-500"
                            >
                                <option>Main Hall</option>
                                <option>VIP Lounge</option>
                                <option>Workshop Stage</option>
                            </select>
                        </div>
                    </div>
                    <div className="flex justify-end gap-2 pt-2">
                        <button type="button" onClick={() => setIsInviteOpen(false)} className="px-3.5 py-2 border border-slate-200 rounded-lg text-xs font-bold text-slate-600">
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isSaving}
                            className="px-4 py-2 bg-orange-600 text-white rounded-lg text-xs font-bold uppercase tracking-wider hover:bg-orange-700 disabled:opacity-60 whitespace-nowrap shrink-0"
                        >
                            {isSaving ? "Saving..." : "Invite"}
                        </button>
                    </div>
                </form>
            </Modal>

            <Modal isOpen={!!deleteTarget} onClose={() => setDeleteTarget(null)} title="Remove Staff Member" maxWidth="sm">
                <div className="space-y-4">
                    <p className="text-xs text-slate-600">Remove {deleteTarget?.name} from this booth?</p>
                    {actionError && <p className="text-xs font-bold text-red-600">{actionError}</p>}
                    <div className="flex justify-end gap-2">
                        <button type="button" onClick={() => setDeleteTarget(null)} className="px-3.5 py-2 border border-slate-200 rounded-lg text-xs font-bold text-slate-600">
                            Cancel
                        </button>
                        <button
                            type="button"
                            onClick={() => void handleDelete()}
                            disabled={isSaving}
                            className="px-4 py-2 bg-red-600 text-white rounded-lg text-xs font-bold uppercase tracking-wider hover:bg-red-700 disabled:opacity-60 whitespace-nowrap shrink-0"
                        >
                            {isSaving ? "Removing..." : "Remove"}
                        </button>
                    </div>
                </div>
            </Modal>
        </div>
    );
}
