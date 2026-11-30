"use client";

import React, { useState } from "react";
import { RefreshCw, ShieldCheck, Lock } from "lucide-react";
import { api } from "@/lib/api";
import { useApiResource } from "@/lib/useApiResource";
import ResourceState, { recordText } from "../_components/resource-state";
import SettingsTabs from "../_components/settings-tabs";

interface ProfileResponse {
    user: {
        id: string;
        name: string;
        email: string;
        role: string;
    };
    booth: {
        id: string;
        name: string;
        description?: string;
        location?: string;
        phoneNumber?: string;
        website?: string;
        contactName?: string;
        contactTitle?: string;
        publicEmail?: string;
        settlementRule?: string;
        [key: string]: unknown;
    };
}

interface ProfileForm {
    name: string;
    email: string;
    boothName: string;
    location: string;
    phoneNumber: string;
}

const EMPTY_FORM: ProfileForm = {
    name: "",
    email: "",
    boothName: "",
    location: "",
    phoneNumber: "",
};

export default function BusinessSettingsPage() {
    const profileResource = useApiResource<ProfileResponse>("/dashboard/business/settings/profile");
    const [formDraft, setFormDraft] = useState<ProfileForm | null>(null);
    const [actionError, setActionError] = useState<string | null>(null);
    const [isSaving, setIsSaving] = useState(false);

    const form: ProfileForm = formDraft ??
        (profileResource.data
            ? {
                  name: recordText(profileResource.data.user, ["name"], ""),
                  email: recordText(profileResource.data.user, ["email"], ""),
                  boothName: recordText(profileResource.data.booth, ["name"], ""),
                  location: recordText(profileResource.data.booth, ["location"], ""),
                  phoneNumber: recordText(profileResource.data.booth, ["phoneNumber"], ""),
              }
            : EMPTY_FORM);

    const updateForm = (patch: Partial<ProfileForm>) => setFormDraft({ ...form, ...patch });

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSaving(true);
        setActionError(null);
        try {
            await api.patch<ProfileResponse>("/dashboard/business/settings/profile", {
                user: { name: form.name.trim(), email: form.email.trim() },
                booth: {
                    name: form.boothName.trim(),
                    location: form.location.trim(),
                    phoneNumber: form.phoneNumber.trim(),
                },
            });
            await profileResource.reload();
            setFormDraft(null);
        } catch (err) {
            setActionError(err instanceof Error ? err.message : "Unable to save profile");
        } finally {
            setIsSaving(false);
        }
    };

    const booth = profileResource.data?.booth;

    return (
        <div className="space-y-5 pb-12">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-slate-200/80">
                <div>
                    <h1 className="text-sm sm:text-base lg:text-lg font-extrabold text-slate-900 tracking-tight uppercase">
                        Business Settings &amp; CHS Identity
                    </h1>
                    <p className="text-[11px] sm:text-xs text-slate-500 font-medium mt-0.5">
                        Manage your Central Hub Solution (CHS) organization profile, team access, and MCOM integrations.
                    </p>
                </div>

                <button
                    type="button"
                    onClick={() => void profileResource.reload()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-white border border-slate-200 text-slate-700 rounded-lg text-[11px] font-bold uppercase tracking-wider hover:bg-slate-50 transition-all self-start sm:self-auto whitespace-nowrap shrink-0"
                >
                    <RefreshCw className={`w-3.5 h-3.5 ${profileResource.loading ? "animate-spin" : ""}`} />
                    Refresh
                </button>
            </div>

            <SettingsTabs />

            {actionError && (
                <div className="bg-white rounded-xl border border-red-100 px-4 py-3 text-xs font-medium text-red-600">
                    {actionError}
                </div>
            )}

            <form onSubmit={handleSave} className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-4 sm:p-5 space-y-4">
                <ResourceState
                    loading={profileResource.loading}
                    error={profileResource.error}
                    empty={!profileResource.data}
                    emptyText="No profile recorded"
                >
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                        <div>
                            <div className="flex items-center gap-2">
                                <h2 className="text-xs sm:text-sm font-bold text-slate-900 uppercase tracking-wider">
                                    Synced Central Hub Solution (CHS) Identity
                                </h2>
                                <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded border border-slate-200 flex items-center gap-1 whitespace-nowrap shrink-0">
                                    <Lock className="w-2.5 h-2.5" /> Partial
                                </span>
                            </div>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                                Company identity is loaded from the live API. Editable contact fields are synced to your booth profile.
                            </p>
                        </div>
                        <ShieldCheck className="w-4 h-4 text-slate-400 shrink-0" />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div className="space-y-1">
                            <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">Registered Business Name</label>
                            <input
                                type="text"
                                required
                                value={form.boothName}
                                onChange={(e) => updateForm({ boothName: e.target.value })}
                                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-orange-500"
                            />
                        </div>
                        <div className="space-y-1">
                            <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">CHS Organization ID</label>
                            <input
                                type="text"
                                readOnly
                                value={booth?.id || ""}
                                placeholder="Not provided"
                                className="w-full px-3 py-2 rounded-lg border border-slate-200/80 bg-slate-50 text-xs font-mono text-slate-700 placeholder:text-slate-400 cursor-not-allowed select-text outline-none"
                            />
                        </div>
                        <div className="space-y-1">
                            <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">Connected MCOM Mall Storefront</label>
                            <input
                                type="text"
                                readOnly
                                value={recordText(booth ?? {}, ["website"], "")}
                                placeholder="Not provided"
                                className="w-full px-3 py-2 rounded-lg border border-slate-200/80 bg-slate-50 text-xs text-slate-700 placeholder:text-slate-400 cursor-not-allowed select-text outline-none"
                            />
                        </div>
                        <div className="space-y-1">
                            <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">Primary Exhibitor Contact</label>
                            <input
                                type="email"
                                required
                                value={form.email}
                                onChange={(e) => updateForm({ email: e.target.value })}
                                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-orange-500"
                            />
                        </div>
                        <div className="space-y-1">
                            <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">Booth Location</label>
                            <input
                                type="text"
                                value={form.location}
                                onChange={(e) => updateForm({ location: e.target.value })}
                                placeholder="Not provided"
                                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-orange-500"
                            />
                        </div>
                        <div className="space-y-1">
                            <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">Settlement Bank Account</label>
                            <input
                                type="text"
                                readOnly
                                value={recordText(booth ?? {}, ["settlementRule"], "")}
                                placeholder="Not provided"
                                className="w-full px-3 py-2 rounded-lg border border-slate-200/80 bg-slate-50 text-xs font-mono text-slate-700 placeholder:text-slate-400 cursor-not-allowed select-text outline-none"
                            />
                        </div>
                    </div>

                    <div className="flex justify-end pt-2">
                        <button
                            type="submit"
                            disabled={isSaving}
                            className="px-4 py-2 bg-orange-600 text-white rounded-lg text-xs font-bold uppercase tracking-wider hover:bg-orange-700 disabled:opacity-60 whitespace-nowrap shrink-0"
                        >
                            {isSaving ? "Saving..." : "Save"}
                        </button>
                    </div>
                </ResourceState>
            </form>
        </div>
    );
}
