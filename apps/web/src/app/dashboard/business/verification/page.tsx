"use client";

import React, { useState } from "react";
import {
    QrCode,
    CheckCircle2,
    XCircle,
    Ticket,
    ShieldCheck,
    Search,
    Camera,
    Copy,
    Check,
} from "lucide-react";
import QRScannerModal from "@/app/component/QRScannerModal";
import { api } from "@/lib/api";
import { useApiResource } from "@/lib/useApiResource";
import ResourceState, { recordText } from "../_components/resource-state";

interface EventsResponse {
    events: Array<{ id: string; name?: string }>;
}

interface VerificationLog {
    id: string;
    visitor: string;
    ticketType: string;
    timestamp: string;
}

interface StationStatus {
    stationName: string;
    status: string;
}

interface CrowdStats {
    totalAttendance: string;
    occupancy: number;
    peakForecast: string;
}

interface ScanResult {
    valid: boolean;
    code: string;
    message: string;
    verificationId: string;
    verifiedAt: string;
}

export default function TicketVerificationPage() {
    const eventsResource = useApiResource<EventsResponse>("/dashboard/business/events");
    const [eventId, setEventId] = useState("");
    const effectiveEventId = eventId || eventsResource.data?.events?.[0]?.id || "";
    const query = effectiveEventId ? `?eventId=${encodeURIComponent(effectiveEventId)}` : "";
    const logsResource = useApiResource<VerificationLog[]>(effectiveEventId ? `/dashboard/business/operations/verification/logs${query}` : null);
    const stationResource = useApiResource<StationStatus>(effectiveEventId ? `/dashboard/business/operations/verification/status${query}` : null);
    const crowdResource = useApiResource<CrowdStats>(effectiveEventId ? `/dashboard/business/operations/crowd/stats${query}` : null);

    const [passCode, setPassCode] = useState("");
    const [isScannerOpen, setIsScannerOpen] = useState(false);
    const [copiedCode, setCopiedCode] = useState(false);
    const [scanResult, setScanResult] = useState<ScanResult | null>(null);
    const [actionError, setActionError] = useState<string | null>(null);
    const [isSaving, setIsSaving] = useState(false);
    const [rejectedScans, setRejectedScans] = useState(0);

    const logs = logsResource.data ?? [];

    const executeVerification = async (rawCode: string) => {
        const clean = rawCode.trim();
        if (!clean) return;

        setIsSaving(true);
        setActionError(null);
        try {
            await api.post(`/dashboard/business/events/check-in/${encodeURIComponent(clean)}`);
            await Promise.all([logsResource.reload(), stationResource.reload(), crowdResource.reload()]);
            setScanResult({
                valid: true,
                code: clean,
                message: "Ticket checked in successfully.",
                verificationId: clean,
                verifiedAt: new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }),
            });
            setPassCode("");
        } catch (err) {
            setRejectedScans((count) => count + 1);
            setScanResult({
                valid: false,
                code: clean,
                message: err instanceof Error ? err.message : "Ticket verification failed",
                verificationId: clean,
                verifiedAt: new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }),
            });
        } finally {
            setIsSaving(false);
        }
    };

    const handleCopyCode = async (code: string) => {
        try {
            await navigator.clipboard.writeText(code);
            setCopiedCode(true);
            window.setTimeout(() => setCopiedCode(false), 1500);
        } catch {
            setCopiedCode(false);
        }
    };

    return (
        <div className="space-y-4 sm:space-y-5 pb-12">
            <div className="pb-2.5 sm:pb-3 border-b border-slate-200/80">
                <h1 className="text-sm sm:text-base lg:text-lg font-extrabold text-slate-900 tracking-tight uppercase">
                    Ticket &amp; Access Pass Verification
                </h1>
                <p className="text-[11px] sm:text-xs text-slate-500 font-medium mt-0.5">
                    Validate visitor QR codes, Season Passes, and MCOM Reward tickets at your booth or session gate.
                </p>
            </div>

            {(eventsResource.error || logsResource.error || stationResource.error || crowdResource.error || actionError) && (
                <div className="bg-white rounded-xl border border-red-100 px-4 py-3 text-xs font-medium text-red-600">
                    {actionError || eventsResource.error || logsResource.error || stationResource.error || crowdResource.error}
                </div>
            )}

            <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-3.5 sm:p-4">
                <div className="space-y-1">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Event</label>
                    <select
                        value={effectiveEventId}
                        onChange={(e) => setEventId(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs text-slate-900 bg-white focus:outline-none focus:border-orange-500"
                    >
                        <option value="">No events available</option>
                        {(eventsResource.data?.events ?? []).map((event) => (
                            <option key={event.id} value={event.id}>
                                {event.name || event.id}
                            </option>
                        ))}
                    </select>
                </div>
            </div>

            <div>
                <div className="flex lg:grid lg:grid-cols-4 gap-2 sm:gap-4 overflow-x-auto no-scrollbar snap-x snap-mandatory -mx-4 px-4 sm:mx-0 sm:px-0 pb-1">
                    {[
                        { label: "Total Checked In", value: crowdResource.data?.totalAttendance || "0", sub: "Live check-ins", icon: CheckCircle2, color: "text-emerald-600" },
                        { label: "Occupancy", value: `${crowdResource.data?.occupancy ?? 0}%`, sub: crowdResource.data?.peakForecast || "No forecast", icon: Ticket, color: "text-orange-600" },
                        { label: "Station Status", value: stationResource.data?.status || "IDLE", sub: stationResource.data?.stationName || "No station", icon: ShieldCheck, color: "text-blue-600" },
                        { label: "Rejected Scans", value: String(rejectedScans), sub: "This session", icon: XCircle, color: "text-red-600" },
                    ].map((stat, i) => (
                        <div key={i} className="w-[44%] min-w-[136px] sm:w-[190px] lg:w-auto shrink-0 snap-start bg-white p-3 sm:p-4 rounded-xl border border-slate-200/80 shadow-sm">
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

            <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-slate-200/80 shadow-sm space-y-2.5 sm:space-y-3">
                <div className="flex items-center justify-between gap-2">
                    <h2 className="text-xs sm:text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5 truncate">
                        <QrCode className="w-4 h-4 text-orange-600 shrink-0" />
                        <span className="truncate">Instant Pass Verification</span>
                    </h2>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1 shrink-0">
                        <span className="w-2 h-2 rounded-full bg-slate-300" />
                        {stationResource.data?.status || "IDLE"}
                    </span>
                </div>

                <div className="block sm:hidden">
                    <button
                        type="button"
                        onClick={() => setIsScannerOpen(true)}
                        className="w-full h-11 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-extrabold uppercase tracking-wider flex items-center justify-center gap-2 transition-all active:scale-[0.99]"
                    >
                        <Camera className="w-4 h-4 text-orange-400" /> Scan QR with Camera
                    </button>
                </div>

                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        void executeVerification(passCode);
                    }}
                    className="flex gap-2"
                >
                    <div className="relative flex-1">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                            type="text"
                            value={passCode}
                            onChange={(e) => setPassCode(e.target.value)}
                            placeholder="Scan QR or enter ticket ID"
                            className="w-full pl-8 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-orange-500 font-mono font-medium"
                        />
                    </div>
                    <button
                        type="button"
                        onClick={() => setIsScannerOpen(true)}
                        className="hidden sm:inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-slate-900 text-white rounded-lg text-xs font-bold uppercase tracking-wider transition-colors shrink-0"
                    >
                        <Camera className="w-3.5 h-3.5 text-orange-400" /> Scan QR
                    </button>
                    <button
                        type="submit"
                        disabled={isSaving}
                        className="px-4 py-2 bg-orange-600 text-white rounded-lg text-xs font-bold uppercase tracking-wider hover:bg-orange-700 disabled:opacity-60 transition-colors shrink-0"
                    >
                        {isSaving ? "Checking..." : "Verify"}
                    </button>
                </form>
            </div>

            {scanResult && (
                <div className="rounded-xl border border-slate-200 bg-white p-3.5 sm:p-5 shadow-sm">
                    <div className="pb-2.5 border-b border-slate-200/80 space-y-1.5">
                        <div className="flex items-center gap-2 w-full">
                            <div className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center shrink-0 ${scanResult.valid ? "bg-emerald-600 text-white" : "bg-red-600 text-white"}`}>
                                {scanResult.valid ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                            </div>
                            <h3 className="text-sm sm:text-base font-extrabold text-slate-900 tracking-tight leading-tight">
                                {scanResult.valid ? "Ticket Accepted" : "Ticket Rejected"}
                            </h3>
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0 ml-auto ${scanResult.valid ? "text-emerald-700 bg-emerald-50 border-emerald-200" : "text-red-700 bg-red-50 border-red-200"}`}>
                                {scanResult.valid ? "Checked In" : "Not Found"}
                            </span>
                        </div>
                        <div className="flex items-center justify-between text-xs pt-0.5">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Pass Code</span>
                            <div className="font-mono text-[11px] sm:text-xs font-bold text-slate-900 border border-slate-200 px-2 py-0.5 rounded flex items-center gap-1.5">
                                <span>{scanResult.code}</span>
                                <button
                                    type="button"
                                    onClick={() => void handleCopyCode(scanResult.code)}
                                    className="text-slate-400 hover:text-slate-600 p-0.5"
                                    aria-label="Copy pass code"
                                >
                                    {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                                </button>
                            </div>
                        </div>
                    </div>
                    <div className="pt-2.5 flex items-center justify-between gap-2.5">
                        <p className="text-[10px] sm:text-[11px] text-slate-500 italic leading-snug">{scanResult.message}</p>
                        <button
                            type="button"
                            onClick={() => setScanResult(null)}
                            className="px-3.5 py-1.5 border border-slate-200 rounded-lg text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors shrink-0"
                        >
                            Dismiss
                        </button>
                    </div>
                </div>
            )}

            <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm divide-y divide-slate-100">
                <div className="p-3.5 sm:p-4 flex items-center justify-between">
                    <h2 className="text-xs sm:text-sm font-bold text-slate-900 uppercase tracking-wider">Recent Check-In Log</h2>
                    <span className="text-[11px] font-bold text-slate-400">{logs.length} scans</span>
                </div>
                <ResourceState loading={logsResource.loading} error={logsResource.error} empty={logs.length === 0 || !effectiveEventId} emptyText={effectiveEventId ? "No scans recorded" : "No event selected"}>
                    {logs.map((item) => (
                        <div key={item.id} className="p-3 sm:p-4 hover:bg-slate-50/70 transition-colors space-y-1">
                            <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider">
                                <div className="flex items-center gap-1.5 truncate">
                                    <span className="text-slate-900 font-extrabold">{recordText(item, ["id"], "Ticket")}</span>
                                    <span className="text-slate-300">•</span>
                                    <span className="text-orange-600 truncate">{recordText(item, ["ticketType"], "General")}</span>
                                    <span className="text-slate-300">•</span>
                                    <span className="text-slate-400 shrink-0">{recordText(item, ["timestamp"], "Live")}</span>
                                </div>
                                <span className="shrink-0 font-bold text-emerald-600">Checked In</span>
                            </div>
                            <p className="text-xs sm:text-sm font-bold text-slate-900 truncate">{recordText(item, ["visitor"], "Visitor")}</p>
                        </div>
                    ))}
                </ResourceState>
            </div>

            <QRScannerModal
                isOpen={isScannerOpen}
                onClose={() => setIsScannerOpen(false)}
                onScan={(detectedCode) => void executeVerification(detectedCode)}
            />
        </div>
    );
}
