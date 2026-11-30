"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
    Ticket,
    ShieldCheck,
    ArrowLeft,
    Users,
    TrendingUp,
    Gift,
    ChevronDown,
    Sliders,
    AlertCircle,
} from "lucide-react";
import Modal from "@/app/component/Modal";
import type { PlatformItem } from "@/lib/api";
import { usePlatformResource } from "@/lib/usePlatformResource";
import { recordText } from "../../_components/resource-state";

interface TicketTemplate {
    id: string;
    name: string;
    description: string;
    priceRange: string;
    minPrice: number;
    maxPrice: number;
    defaultPrice: number;
    isGiftOnly: boolean;
}

interface TicketTier {
    id: string;
    name: string;
    templateName: string;
    minCap: number;
    maxCap: number;
    currentPrice: number;
    sold: number;
    quota: number;
    status: string;
}

export default function TicketTiersPage() {
    const templatesResource = usePlatformResource<PlatformItem>("ticket_template", { isPublic: true });
    const tiersResource = usePlatformResource<PlatformItem>("business_ticket_tier");
    const [showCapPolicy, setShowCapPolicy] = useState(false);
    const [editingTier, setEditingTier] = useState<TicketTier | null>(null);
    const [priceInput, setPriceInput] = useState<number | string>(0);
    const [quotaInput, setQuotaInput] = useState<number | string>(0);
    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [selectedTemplateId, setSelectedTemplateId] = useState("");
    const [newPassName, setNewPassName] = useState("");
    const [newPassPrice, setNewPassPrice] = useState<number | string>(25);
    const [newPassQuota, setNewPassQuota] = useState<number | string>(100);
    const [actionError, setActionError] = useState<string | null>(null);
    const [isSaving, setIsSaving] = useState(false);

    const adminTemplates: TicketTemplate[] = (templatesResource.data ?? []).map((item) => {
        const minPrice = Number(recordText(item, ["minPrice"], "0")) || 0;
        const maxPrice = Number(recordText(item, ["maxPrice"], "0")) || 0;
        return {
            id: item.id,
            name: recordText(item, ["name", "title"], "Unnamed template"),
            description: recordText(item, ["description"], ""),
            priceRange: recordText(item, ["priceRange"], `£${minPrice} - £${maxPrice}`),
            minPrice,
            maxPrice,
            defaultPrice: Number(recordText(item, ["defaultPrice"], "0")) || (maxPrice === 0 ? 0 : Math.round((minPrice + maxPrice) / 2)),
            isGiftOnly: recordText(item, ["isGiftOnly"], "false").toLowerCase() === "true" || maxPrice === 0,
        };
    });

    const tiers: TicketTier[] = (tiersResource.data ?? []).map((item) => ({
        id: item.id,
        name: recordText(item, ["name"], "Unnamed pass"),
        templateName: recordText(item, ["templateName"], "Admin template"),
        minCap: Number(recordText(item, ["minCap"], "0")) || 0,
        maxCap: Number(recordText(item, ["maxCap"], "0")) || 0,
        currentPrice: Number(recordText(item, ["currentPrice", "price"], "0")) || 0,
        sold: Number(recordText(item, ["sold"], "0")) || 0,
        quota: Number(recordText(item, ["quota"], "0")) || 0,
        status: recordText(item, ["status"], "Active"),
    }));

    const activeTemplate =
        adminTemplates.find((t) => t.id === selectedTemplateId) || adminTemplates[0];
    const newPriceNum = Number(newPassPrice);
    const newQuotaNum = Number(newPassQuota);
    const isNewFree = activeTemplate?.maxPrice === 0 || activeTemplate?.isGiftOnly;
    const isNewOverCap = !isNewFree && activeTemplate ? newPriceNum > activeTemplate.maxPrice : false;
    const isNewUnderCap = !isNewFree && activeTemplate ? newPriceNum < activeTemplate.minPrice : false;
    const isNewPriceValid = isNewFree
        ? newPriceNum === 0
        : newPassPrice !== "" && !isNewOverCap && !isNewUnderCap;
    const isNewQuotaValid = newPassQuota !== "" && newQuotaNum >= 1;

    const openCreateModal = () => {
        const first = adminTemplates[0];
        if (!first) return;
        setSelectedTemplateId(first.id);
        setNewPassName("");
        setNewPassPrice(first.maxPrice === 0 ? 0 : (first.defaultPrice ?? first.minPrice));
        setNewPassQuota(100);
        setIsCreateOpen(true);
    };

    const handleCreatePass = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newPassName.trim() || !isNewPriceValid || !isNewQuotaValid || !activeTemplate) return;

        setIsSaving(true);
        setActionError(null);
        try {
            await tiersResource.create({
                name: newPassName.trim(),
                templateName: activeTemplate.name,
                templateId: activeTemplate.id,
                minCap: activeTemplate.minPrice,
                maxCap: activeTemplate.maxPrice,
                currentPrice: isNewFree ? 0 : newPriceNum,
                sold: 0,
                quota: newQuotaNum,
                status: isNewFree ? "Synced with MCOM Rewards" : "Active",
            });
            setIsCreateOpen(false);
            setNewPassName("");
        } catch (err) {
            setActionError(err instanceof Error ? err.message : "Unable to create pass");
        } finally {
            setIsSaving(false);
        }
    };

    const openEditModal = (tier: TicketTier) => {
        setEditingTier(tier);
        setPriceInput(tier.currentPrice);
        setQuotaInput(tier.quota);
    };

    const numPrice = Number(priceInput);
    const numQuota = Number(quotaInput);

    const isOverMaxCap = editingTier ? (editingTier.maxCap > 0 && numPrice > editingTier.maxCap) : false;
    const isUnderMinCap = editingTier ? (numPrice < editingTier.minCap) : false;
    const isPriceValid = editingTier
        ? (editingTier.maxCap === 0 ? numPrice === 0 : !isOverMaxCap && !isUnderMinCap && priceInput !== "")
        : false;
    const isQuotaValid = editingTier ? (numQuota >= editingTier.sold && quotaInput !== "") : false;

    const handleSaveTier = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingTier || !isPriceValid || !isQuotaValid) return;

        setIsSaving(true);
        setActionError(null);
        try {
            await tiersResource.update(editingTier.id, {
                currentPrice: numPrice,
                quota: numQuota,
            });
            setEditingTier(null);
        } catch (err) {
            setActionError(err instanceof Error ? err.message : "Unable to update pass");
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="space-y-5 pb-12">
            {/* Compact Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-slate-200/80">
                <div>
                    <Link
                        href="/dashboard/business/events"
                        className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-500 hover:text-orange-600 uppercase tracking-wider mb-1 transition-colors"
                    >
                        <ArrowLeft className="w-3.5 h-3.5" /> Back to My Events
                    </Link>
                    <h1 className="text-sm sm:text-base lg:text-lg font-extrabold text-slate-900 tracking-tight uppercase">
                        Ticket Tiers & Admin Price Caps
                    </h1>
                    <p className="text-[11px] sm:text-xs text-slate-500 font-medium mt-0.5">
                        Configure ticket pricing within Super Admin season pass caps and allocate MCOM Reward passes.
                    </p>
                </div>

                <div className="flex items-center gap-2">
                    <Link
                        href="/dashboard/business/sales/links"
                        className="px-3 py-1.5 bg-white border border-slate-200 text-slate-700 rounded-lg text-[11px] font-bold uppercase tracking-wider hover:border-orange-500 hover:text-orange-600 transition-all"
                    >
                        Assign Pass Links
                    </Link>
                    <button
                        type="button"
                        onClick={openCreateModal}
                        disabled={adminTemplates.length === 0}
                        className="px-3.5 py-1.5 bg-orange-600 text-white rounded-lg text-[11px] font-bold uppercase tracking-wider hover:bg-orange-700 transition-all cursor-pointer disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed"
                    >
                        + New Event Pass
                    </button>
                </div>
            </div>

            {/* Horizontal-Scroll KPI Strip */}
            <div>
                <div className="flex lg:grid lg:grid-cols-4 gap-2.5 sm:gap-4 overflow-x-auto no-scrollbar snap-x snap-mandatory -mx-4 px-4 sm:mx-0 sm:px-0 pb-1">
                    {[
                        { label: "Passes Issued", value: String(tiers.reduce((sum, tier) => sum + tier.sold, 0)), sub: `${tiers.length} tiers configured`, icon: Ticket, color: "text-orange-600" },
                        { label: "Gross Ticket Sales", value: `£${tiers.reduce((sum, tier) => sum + tier.sold * tier.currentPrice, 0).toLocaleString()}`, sub: "From configured tiers", icon: TrendingUp, color: "text-emerald-600" },
                        { label: "MCOM Gift Passes", value: String(tiers.filter((tier) => tier.currentPrice === 0).reduce((sum, tier) => sum + tier.sold, 0)), sub: "Free and reward passes", icon: Gift, color: "text-purple-600" },
                        { label: "Remaining Quota", value: String(tiers.reduce((sum, tier) => sum + Math.max(0, tier.quota - tier.sold), 0)), sub: "Available passes", icon: Users, color: "text-blue-600" },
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

            {/* Clean 3-Line Ticket Tier Rows */}
            <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm divide-y divide-slate-100">
                <div className="p-3.5 sm:p-4 flex items-center justify-between">
                    <h2 className="text-xs sm:text-sm font-bold text-slate-900 uppercase tracking-wider">
                        Active Admin Ticket Templates
                    </h2>
                    <span className="text-[11px] font-bold text-slate-400 whitespace-nowrap shrink-0">{tiers.length} tiers</span>
                </div>

                {(templatesResource.error || tiersResource.error || actionError) && (
                    <p className="px-3.5 py-3 text-xs font-bold text-red-600">
                        {actionError || templatesResource.error || tiersResource.error}
                    </p>
                )}
                {tiersResource.loading && tiers.length === 0 && (
                    <div className="p-8 text-center text-xs text-slate-500">Loading...</div>
                )}
                {!tiersResource.loading && tiers.length === 0 && (
                    <div className="p-8 text-center text-xs text-slate-500">No ticket tiers recorded</div>
                )}

                {tiers.map((tier) => (
                    <div
                        key={tier.id}
                        className="p-3.5 sm:p-4 hover:bg-slate-50/70 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                        <div className="min-w-0 flex-1 space-y-1">
                            {/* Line 1 */}
                            <div className="flex items-center justify-between sm:justify-start gap-2 text-[10px] font-bold uppercase tracking-wider">
                                <div className="flex items-center gap-1.5 truncate">
                                    <span className="text-slate-900 font-extrabold">{tier.id}</span>
                                    <span className="text-slate-300">•</span>
                                    <span className="text-orange-600">{tier.templateName}</span>
                                    <span className="text-slate-300">•</span>
                                    <span className="text-slate-500">
                                        Admin Cap: £{tier.minCap}–£{tier.maxCap}
                                    </span>
                                </div>
                                <span className="text-emerald-600 shrink-0">{tier.status}</span>
                            </div>

                            {/* Line 2 */}
                            <p className="text-xs sm:text-sm font-bold text-slate-900 truncate">{tier.name}</p>

                            {/* Line 3 */}
                            <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                                <span>
                                    Your Price:{" "}
                                    <strong className="text-slate-900">
                                        {tier.currentPrice === 0 ? "Free / Gift" : `£${tier.currentPrice}`}
                                    </strong>
                                </span>
                                <span className="text-slate-300">•</span>
                                <span>
                                    Issued: <strong className="text-slate-900">{tier.sold} / {tier.quota}</strong>
                                </span>
                            </div>
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100 shrink-0">
                            <button
                                onClick={() => openEditModal(tier)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 text-white rounded-lg text-[11px] font-bold uppercase tracking-wider hover:bg-orange-600 transition-colors"
                            >
                                <Sliders className="w-3.5 h-3.5" /> Adjust Price / Quota
                            </button>
                        </div>
                    </div>
                ))}
            </div>

            {/* Collapsible Admin Price Cap Explanation */}
            <div className="bg-slate-900 text-white rounded-xl overflow-hidden border border-slate-800">
                <button
                    onClick={() => setShowCapPolicy(!showCapPolicy)}
                    className="w-full p-3.5 sm:p-4 flex items-center justify-between text-left"
                >
                    <div className="flex items-center gap-2.5 min-w-0">
                        <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                        <div className="min-w-0">
                            <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wider truncate">
                                Why Ticket Prices Are Capped by Admin Templates
                            </h3>
                            <p className="text-[11px] text-slate-400 truncate">
                                Protects visitor trust and aligns booth sessions with Seasonal Expo pass tiers.
                            </p>
                        </div>
                    </div>
                    <ChevronDown
                        className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                            showCapPolicy ? "rotate-180" : ""
                        }`}
                    />
                </button>
                {showCapPolicy && (
                    <div className="px-3.5 pb-4 sm:px-4 pt-2 border-t border-slate-800 text-xs text-slate-300 space-y-1.5">
                        <p>• Super Admin defines maximum price ceilings per template so exhibitors cannot overcharge above the Season Expo Pass.</p>
                        <p>• Need a higher custom ceiling for an executive summit? Request a custom template review via Support.</p>
                    </div>
                )}
            </div>

            {/* Edit Price / Quota Modal */}
            <Modal
                isOpen={!!editingTier}
                onClose={() => setEditingTier(null)}
                title={`Configure ${editingTier?.id || ""}`}
            >
                {editingTier && (
                    <form onSubmit={handleSaveTier} className="space-y-4">
                        <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 text-xs space-y-1">
                            <div className="flex items-center justify-between gap-2">
                                <p className="font-bold text-slate-900">{editingTier.name}</p>
                                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 shrink-0">
                                    Cap Protected
                                </span>
                            </div>
                            <p className="text-slate-500">
                                Template: <strong className="text-orange-600">{editingTier.templateName}</strong> (Allowed Cap: £{editingTier.minCap} – £{editingTier.maxCap})
                            </p>
                        </div>

                        <div className="space-y-1">
                            <div className="flex items-center justify-between gap-1">
                                <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                                    Ticket Price (£{editingTier.minCap} – £{editingTier.maxCap})
                                </label>
                                <span className="text-[10px] font-bold text-orange-600 bg-orange-50 px-2 py-0.5 rounded border border-orange-200">
                                    Admin Cap: Max £{editingTier.maxCap}
                                </span>
                            </div>
                            <input
                                type="number"
                                min={editingTier.minCap}
                                max={editingTier.maxCap}
                                disabled={editingTier.maxCap === 0}
                                value={priceInput}
                                onChange={(e) => {
                                    const raw = e.target.value;
                                    if (raw === "") {
                                        setPriceInput("");
                                        return;
                                    }
                                    const val = Number(raw);
                                    if (isNaN(val)) return;
                                    // Hard cap: If user attempts to add more than admin cap, clamp immediately
                                    if (editingTier.maxCap > 0 && val > editingTier.maxCap) {
                                        setPriceInput(editingTier.maxCap);
                                    } else {
                                        setPriceInput(val);
                                    }
                                }}
                                className={`w-full px-3 py-2 rounded-lg border text-xs font-bold focus:outline-none disabled:bg-slate-100 ${
                                    isOverMaxCap || isUnderMinCap
                                        ? "border-red-500 ring-1 ring-red-500 bg-red-50/20 text-red-900 focus:border-red-500"
                                        : "border-slate-200 text-slate-900 focus:border-orange-500"
                                }`}
                            />
                            {isOverMaxCap && (
                                <p className="text-[11px] font-bold text-red-600 flex items-center gap-1 mt-1">
                                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                                    Cannot exceed the Super Admin price cap of £{editingTier.maxCap}.
                                </p>
                            )}
                            {isUnderMinCap && (
                                <p className="text-[11px] font-bold text-red-600 flex items-center gap-1 mt-1">
                                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                                    Ticket price must be at least £{editingTier.minCap}.
                                </p>
                            )}
                        </div>

                        <div className="space-y-1">
                            <div className="flex items-center justify-between gap-1">
                                <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                                    Total Pass Quota
                                </label>
                                <span className="text-[10px] text-slate-500">
                                    {editingTier.sold} passes already issued
                                </span>
                            </div>
                            <input
                                type="number"
                                min={editingTier.sold}
                                value={quotaInput}
                                onChange={(e) => {
                                    const raw = e.target.value;
                                    setQuotaInput(raw === "" ? "" : Number(raw));
                                }}
                                className={`w-full px-3 py-2 rounded-lg border text-xs font-bold focus:outline-none ${
                                    !isQuotaValid
                                        ? "border-red-500 ring-1 ring-red-500 bg-red-50/20 text-red-900 focus:border-red-500"
                                        : "border-slate-200 text-slate-900 focus:border-orange-500"
                                }`}
                            />
                            {!isQuotaValid && (
                                <p className="text-[11px] font-bold text-red-600 flex items-center gap-1 mt-1">
                                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                                    Quota cannot be lower than the {editingTier.sold} passes already issued.
                                </p>
                            )}
                        </div>

                        <div className="flex justify-end gap-2 pt-2">
                            <button
                                type="button"
                                onClick={() => setEditingTier(null)}
                                className="px-3.5 py-2 border border-slate-200 rounded-lg text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={!isPriceValid || !isQuotaValid || isSaving}
                                className="px-4 py-2 rounded-lg bg-orange-600 text-white text-xs font-bold uppercase tracking-wider hover:bg-orange-700 cursor-pointer shadow-sm disabled:bg-slate-200 disabled:text-slate-400 whitespace-nowrap shrink-0"
                            >
                                {isSaving ? "Saving..." : "Save"}
                            </button>
                        </div>
                    </form>
                )}
            </Modal>

            {/* Create New Event Pass Modal (Mobile Responsive + Admin Cap Enforced) */}
            <Modal
                isOpen={isCreateOpen}
                onClose={() => setIsCreateOpen(false)}
                title="Create New Event Pass"
            >
                <form onSubmit={handleCreatePass} className="space-y-4">
                    <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block">
                            Admin Ticket Template
                        </label>
                        <select
                            value={selectedTemplateId}
                            onChange={(e) => {
                                const tplId = e.target.value;
                                setSelectedTemplateId(tplId);
                                const tpl = adminTemplates.find((t) => t.id === tplId);
                                if (tpl) {
                                    setNewPassPrice(tpl.maxPrice === 0 ? 0 : (tpl.defaultPrice ?? tpl.minPrice));
                                }
                            }}
                            className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs font-bold text-slate-900 focus:outline-none focus:border-orange-500 bg-white cursor-pointer"
                        >
                            {adminTemplates.map((tpl) => (
                                <option key={tpl.id} value={tpl.id}>
                                    {tpl.name} ({tpl.priceRange})
                                </option>
                            ))}
                        </select>
                        {activeTemplate?.description && (
                            <p className="text-[11px] text-slate-500">{activeTemplate.description}</p>
                        )}
                    </div>

                    <div className="space-y-1">
                        <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block">
                            Event Pass Name
                        </label>
                        <input
                            type="text"
                            required
                            value={newPassName}
                            onChange={(e) => setNewPassName(e.target.value)}
                            placeholder="Event pass name"
                            className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs font-bold text-slate-900 focus:outline-none focus:border-orange-500"
                        />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                            <div className="flex items-center justify-between gap-1">
                                <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                                    Pass Price (£)
                                </label>
                                <span className="text-[10px] font-bold text-orange-600">
                                    Cap: {isNewFree ? "£0 (Free)" : `£${activeTemplate?.minPrice}–£${activeTemplate?.maxPrice}`}
                                </span>
                            </div>
                            <input
                                type="number"
                                min={activeTemplate?.minPrice ?? 0}
                                max={activeTemplate?.maxPrice ?? 0}
                                disabled={isNewFree}
                                value={newPassPrice}
                                onChange={(e) => {
                                    const raw = e.target.value;
                                    setNewPassPrice(raw === "" ? "" : Number(raw));
                                }}
                                className={`w-full px-3 py-2 rounded-lg border text-xs font-bold focus:outline-none disabled:bg-slate-100 disabled:text-slate-400 ${
                                    !isNewPriceValid
                                        ? "border-red-500 ring-1 ring-red-500 bg-red-50/20 text-red-900"
                                        : "border-slate-200 text-slate-900 focus:border-orange-500"
                                }`}
                            />
                            {isNewOverCap && (
                                <p className="text-[11px] font-bold text-red-600 flex items-center gap-1">
                                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                                    Max cap is £{activeTemplate?.maxPrice}.
                                </p>
                            )}
                            {isNewUnderCap && (
                                <p className="text-[11px] font-bold text-red-600 flex items-center gap-1">
                                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                                    Min price is £{activeTemplate?.minPrice}.
                                </p>
                            )}
                        </div>

                        <div className="space-y-1">
                            <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block">
                                Total Pass Quota
                            </label>
                            <input
                                type="number"
                                min={1}
                                value={newPassQuota}
                                onChange={(e) => {
                                    const raw = e.target.value;
                                    setNewPassQuota(raw === "" ? "" : Number(raw));
                                }}
                                className={`w-full px-3 py-2 rounded-lg border text-xs font-bold focus:outline-none ${
                                    !isNewQuotaValid
                                        ? "border-red-500 ring-1 ring-red-500 bg-red-50/20 text-red-900"
                                        : "border-slate-200 text-slate-900 focus:border-orange-500"
                                }`}
                            />
                            {!isNewQuotaValid && (
                                <p className="text-[11px] font-bold text-red-600 flex items-center gap-1">
                                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                                    Quota must be at least 1.
                                </p>
                            )}
                        </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                        <button
                            type="button"
                            onClick={() => setIsCreateOpen(false)}
                            className="px-3.5 py-2 border border-slate-200 rounded-lg text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={!newPassName.trim() || !isNewPriceValid || !isNewQuotaValid || isSaving}
                            className="px-4 py-2 rounded-lg bg-orange-600 text-white text-xs font-bold uppercase tracking-wider hover:bg-orange-700 cursor-pointer shadow-sm disabled:bg-slate-200 disabled:text-slate-400 whitespace-nowrap shrink-0"
                        >
                            {isSaving ? "Saving..." : "Create"}
                        </button>
                    </div>
                </form>
            </Modal>
        </div>
    );
}
