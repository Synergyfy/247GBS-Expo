"use client";

import React, { useState, useEffect } from "react";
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
    Info,
    CheckCircle2,
} from "lucide-react";
import Modal from "@/app/component/Modal";
import {
    GlobalTicketTemplate,
    DEFAULT_TICKET_TEMPLATES,
    getStoredTicketTemplates,
} from "@/data/ticketTemplates";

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
    const [showCapPolicy, setShowCapPolicy] = useState(false);
    const [editingTier, setEditingTier] = useState<TicketTier | null>(null);
    const [priceInput, setPriceInput] = useState<number | string>(0);
    const [quotaInput, setQuotaInput] = useState<number | string>(0);

    // Create New Event Pass Modal state (synced with Admin Ticket Templates)
    const [adminTemplates, setAdminTemplates] = useState<GlobalTicketTemplate[]>(DEFAULT_TICKET_TEMPLATES);
    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [selectedTemplateId, setSelectedTemplateId] = useState(DEFAULT_TICKET_TEMPLATES[0].id);
    const [newPassName, setNewPassName] = useState("");
    const [newPassPrice, setNewPassPrice] = useState<number | string>(25);
    const [newPassQuota, setNewPassQuota] = useState<number | string>(100);
    const [toastMsg, setToastMsg] = useState<string | null>(null);

    useEffect(() => {
        const load = () => {
            const loaded = getStoredTicketTemplates().filter((t) => t.status === "Active");
            if (loaded.length > 0) {
                setAdminTemplates(loaded);
                setSelectedTemplateId((prev) =>
                    loaded.some((t) => t.id === prev) ? prev : loaded[0].id
                );
            }
        };
        load();
        window.addEventListener("ticket_templates_changed", load);
        return () => window.removeEventListener("ticket_templates_changed", load);
    }, []);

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
        setSelectedTemplateId(first.id);
        setNewPassName("");
        setNewPassPrice(first.maxPrice === 0 ? 0 : (first.defaultPrice ?? first.minPrice));
        setNewPassQuota(100);
        setIsCreateOpen(true);
    };

    const handleCreatePass = (e: React.FormEvent) => {
        e.preventDefault();
        if (!newPassName.trim() || !isNewPriceValid || !isNewQuotaValid || !activeTemplate) return;
        const created: TicketTier = {
            id: `T-0${tiers.length + 1}`,
            name: newPassName.trim(),
            templateName: activeTemplate.name,
            minCap: activeTemplate.minPrice,
            maxCap: activeTemplate.maxPrice,
            currentPrice: isNewFree ? 0 : newPriceNum,
            sold: 0,
            quota: newQuotaNum,
            status: isNewFree ? "Synced with MCOM Rewards" : "Active",
        };
        setTiers((prev) => [created, ...prev]);
        setIsCreateOpen(false);
        setToastMsg(`Created "${created.name}" under ${activeTemplate.name}!`);
        setTimeout(() => setToastMsg(null), 3500);
    };

    const [tiers, setTiers] = useState<TicketTier[]>([
        {
            id: "T-01",
            name: "Standard Booth & Keynote Pass",
            templateName: "Admin General Access Template",
            minCap: 0,
            maxCap: 50,
            currentPrice: 25,
            sold: 310,
            quota: 400,
            status: "Active",
        },
        {
            id: "T-02",
            name: "VIP Executive Demo & Consultation Pass",
            templateName: "Admin VIP Tier Template",
            minCap: 50,
            maxCap: 250,
            currentPrice: 120,
            sold: 37,
            quota: 50,
            status: "Active",
        },
        {
            id: "T-03",
            name: "MCOM Loyalty & Referral Gift Pass",
            templateName: "Admin Reward Pass Template",
            minCap: 0,
            maxCap: 0,
            currentPrice: 0,
            sold: 65,
            quota: 100,
            status: "Synced with MCOM Rewards",
        },
    ]);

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

    const handleSaveTier = (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingTier) return;
        if (!isPriceValid || !isQuotaValid) return;
        setTiers(
            tiers.map((t) =>
                t.id === editingTier.id ? { ...t, currentPrice: numPrice, quota: numQuota } : t
            )
        );
        setEditingTier(null);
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
                        className="px-3.5 py-1.5 bg-orange-600 text-white rounded-lg text-[11px] font-bold uppercase tracking-wider hover:bg-orange-700 transition-all cursor-pointer"
                    >
                        + New Event Pass
                    </button>
                </div>
            </div>

            {/* Horizontal-Scroll KPI Strip */}
            <div>
                <div className="flex lg:grid lg:grid-cols-4 gap-2.5 sm:gap-4 overflow-x-auto no-scrollbar snap-x snap-mandatory -mx-4 px-4 sm:mx-0 sm:px-0 pb-1">
                    {[
                        { label: "Passes Issued", value: "412", sub: "Across 3 active templates", icon: Ticket, color: "text-orange-600" },
                        { label: "Gross Ticket Sales", value: "£12,190", sub: "100% cap compliant", icon: TrendingUp, color: "text-emerald-600" },
                        { label: "MCOM Gift Passes", value: "65 / 100", sub: "Synced to MCOM Rewards", icon: Gift, color: "text-purple-600" },
                        { label: "Remaining Quota", value: "138", sub: "Available for booking", icon: Users, color: "text-blue-600" },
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
                    <span className="text-[11px] font-bold text-emerald-600">Season Cap Enforced</span>
                </div>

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
                                disabled={!isPriceValid || !isQuotaValid}
                                className={`px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wider transition-colors ${
                                    !isPriceValid || !isQuotaValid
                                        ? "bg-slate-200 text-slate-400 cursor-not-allowed"
                                        : "bg-orange-600 text-white hover:bg-orange-700 cursor-pointer shadow-sm"
                                }`}
                            >
                                Save Changes
                            </button>
                        </div>
                    </form>
                )}
            </Modal>

            {/* Floating Toast */}
            {toastMsg && (
                <div className="fixed top-6 right-4 sm:right-8 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-xl shadow-lg text-xs font-bold flex items-center gap-2 max-w-sm">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>{toastMsg}</span>
                </div>
            )}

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
                            placeholder="e.g. Early Bird Workshop Pass"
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
                            disabled={!newPassName.trim() || !isNewPriceValid || !isNewQuotaValid}
                            className={`px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wider transition-colors ${
                                !newPassName.trim() || !isNewPriceValid || !isNewQuotaValid
                                    ? "bg-slate-200 text-slate-400 cursor-not-allowed"
                                    : "bg-orange-600 text-white hover:bg-orange-700 cursor-pointer shadow-sm"
                            }`}
                        >
                            Create
                        </button>
                    </div>
                </form>
            </Modal>
        </div>
    );
}
