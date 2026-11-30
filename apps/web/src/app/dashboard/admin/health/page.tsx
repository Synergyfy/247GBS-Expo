"use client";

import { useMemo, useState } from "react";
import {
  Activity,
  Database,
  Globe,
  Cpu,
  Terminal,
  History,
  Download,
  X
} from "lucide-react";
import { useApiResource } from "@/lib/useApiResource";
import type { PlatformItem } from "@/lib/api";

function readText(source: Record<string, unknown>, keys: string[], fallback = "—"): string {
  for (const key of keys) {
    const value = source[key];
    if (typeof value === "string" && value.trim()) return value;
    if (typeof value === "number") return String(value);
  }
  return fallback;
}

function formatDate(value: unknown): string {
  if (typeof value !== "string") return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function auditLine(record: PlatformItem): string {
  const source = record as Record<string, unknown>;
  const action = readText(source, ["action", "event", "title"], record.key ?? "audit");
  const actor = readText(source, ["actor", "user", "email"], "System");
  return `${formatDate(record.createdAt)} | ${action} | ${actor} | ${record.id}`;
}

export default function SystemHealthPage() {
  const healthResource = useApiResource<Record<string, unknown>>("/admin/health");
  const auditResource = useApiResource<PlatformItem[]>("/admin/audit-logs");
  const [activeTab, setActiveTab] = useState("overview");
  const [showConsoleModal, setShowConsoleModal] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const health = healthResource.data ?? {};
  const audits = useMemo(() => auditResource.data ?? [], [auditResource.data]);

  const healthStats = [
    {
      label: "API Latency",
      value: readText(health, ["latencyMs", "apiLatency"], "—"),
      statusText: readText(health, ["status"], "No telemetry"),
      statusColor: "text-emerald-600",
      icon: Activity,
      iconColor: "text-orange-600",
    },
    {
      label: "DB Clusters",
      value: readText(health, ["database", "dbStatus"], "—"),
      statusText: readText(health, ["dbStatus"], "Database status"),
      statusColor: "text-slate-400",
      icon: Database,
      iconColor: "text-orange-600",
    },
    {
      label: "CHS Gateway",
      value: readText(health, ["gateway", "chsGateway"], readText(health, ["status"], "—")),
      statusText: readText(health, ["gatewayStatus"], "Gateway status"),
      statusColor: "text-slate-400",
      icon: Globe,
      iconColor: "text-orange-600",
    },
    {
      label: "CPU Load",
      value: readText(health, ["cpuLoad", "cpu"], "—"),
      statusText: formatDate(health.timestamp),
      statusColor: "text-slate-400",
      icon: Cpu,
      iconColor: "text-orange-600",
    },
  ];

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  const handleExportLogs = () => {
    const lines = [
      "247GBS DIGITAL EXPO — SYSTEM TELEMETRY & AUDIT LOGS",
      `Generated: ${new Date().toISOString()}`,
      "===================================================",
      JSON.stringify(health, null, 2),
      ...audits.map(auditLine),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `247GBS-Health-Logs-${Date.now()}.log`;
    link.click();
    URL.revokeObjectURL(url);
    showToast("Telemetry export downloaded");
  };

  const error = healthResource.error ?? auditResource.error;

  return (
    <div className="space-y-5 sm:space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-sm sm:text-base lg:text-lg font-extrabold text-slate-900 tracking-tight uppercase">
            System Health & Telemetry
          </h1>
          <p className="text-[11px] sm:text-xs text-slate-500 font-medium">
            Monitor infrastructure performance, API latency, and CHS cluster connectivity.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setShowConsoleModal(true)}
            className="bg-white border border-slate-200/80 text-slate-700 px-3.5 py-2 rounded-xl text-xs font-bold hover:bg-slate-50 inline-flex items-center gap-1.5 shadow-2xs cursor-pointer"
          >
            <Terminal className="w-3.5 h-3.5 text-slate-500" />
            <span>Live Console</span>
          </button>
          <button
            type="button"
            onClick={handleExportLogs}
            className="bg-orange-600 text-white px-4 py-2 rounded-xl text-xs font-bold hover:bg-orange-700 shadow-sm inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Logs</span>
          </button>
        </div>
      </div>

      <div className="flex gap-5 sm:gap-8 border-b border-slate-200 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">
        {[
          { id: "overview", label: "Health Overview", icon: <Activity className="w-4 h-4" /> },
          { id: "audits", label: "Audit Stream", icon: <History className="w-4 h-4" /> },
          { id: "infrastructure", label: "Infrastructure", icon: <Database className="w-4 h-4" /> },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`pb-3 text-xs sm:text-sm font-bold uppercase tracking-wider transition-all relative flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === tab.id ? "text-orange-600" : "text-slate-400 hover:text-slate-900"
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
            {activeTab === tab.id && (
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-orange-600 rounded-t-full" />
            )}
          </button>
        ))}
      </div>

      {error && <p className="text-xs font-bold text-red-600">{error}</p>}

      <div>
        {activeTab === "overview" && (
          <div className="space-y-5 sm:space-y-6">
            <div>
              <div className="flex lg:grid lg:grid-cols-4 gap-2.5 sm:gap-4 overflow-x-auto no-scrollbar snap-x snap-mandatory -mx-4 px-4 sm:mx-0 sm:px-0 pb-1">
                {healthStats.map((stat, i) => {
                  const IconComponent = stat.icon;
                  return (
                    <div
                      key={i}
                      className="w-[50%] min-w-[168px] sm:w-[190px] lg:w-auto shrink-0 snap-start bg-white p-3 sm:p-4 rounded-2xl border border-slate-200/80 shadow-2xs flex flex-col justify-between"
                    >
                      <div className="flex items-center justify-between gap-1.5 mb-1">
                        <span className="text-[11px] sm:text-xs font-bold text-slate-500 truncate">
                          {stat.label}
                        </span>
                        <IconComponent className={`w-3.5 h-3.5 ${stat.iconColor} shrink-0`} />
                      </div>
                      <h3 className="text-base sm:text-lg lg:text-xl font-extrabold text-slate-900 leading-none truncate">
                        {stat.value}
                      </h3>
                      <p className={`text-[10px] sm:text-[11px] font-bold mt-0.5 truncate ${stat.statusColor}`}>
                        {stat.statusText}
                      </p>
                    </div>
                  );
                })}
              </div>
              <div className="flex items-center justify-center gap-1.5 mt-2 lg:hidden">
                <span className="w-4 h-1 rounded-full bg-orange-600" />
                <span className="w-1.5 h-1 rounded-full bg-slate-300" />
                <span className="w-1.5 h-1 rounded-full bg-slate-300" />
                <span className="w-1.5 h-1 rounded-full bg-slate-300" />
              </div>
            </div>

            <div className="bg-slate-900 rounded-2xl sm:rounded-3xl border border-slate-800 shadow-lg overflow-hidden">
              <div className="p-4 sm:p-6 border-b border-white/10 flex justify-between items-center bg-white/5">
                <h3 className="text-sm sm:text-base font-extrabold text-white uppercase tracking-tight">
                  Real-Time Telemetry Stream
                </h3>
                <span className="text-slate-400 text-[10px] font-black uppercase tracking-wider whitespace-nowrap shrink-0">
                  {audits.length} events
                </span>
              </div>
              {audits.length > 0 ? (
                <div className="divide-y divide-white/10 font-mono text-[11px] text-slate-300">
                  {audits.slice(0, 10).map((record) => (
                    <div key={record.id} className="px-4 sm:px-6 py-3 break-all">
                      {auditLine(record)}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-8 text-center font-mono text-xs text-slate-400">
                  <Terminal className="w-7 h-7 text-slate-600 mx-auto mb-2" />
                  <p className="font-sans text-sm font-bold text-white">No telemetry available</p>
                  <p className="font-sans text-[11px] text-slate-500 mt-0.5">
                    {auditResource.loading ? "Loading audit stream..." : "Events will appear here once streaming starts."}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab !== "overview" && (
          <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-2xs p-4 sm:p-6">
            <h3 className="text-base sm:text-lg font-extrabold text-slate-900 mb-3 uppercase tracking-tight">
              {activeTab === "audits" ? "Audit Stream" : "Infrastructure Snapshot"}
            </h3>
            {activeTab === "audits" ? (
              audits.length > 0 ? (
                <div className="divide-y divide-slate-100">
                  {audits.map((record) => (
                    <div key={record.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <p className="text-xs font-bold text-slate-900 break-all">{auditLine(record)}</p>
                      <span className="text-[10px] font-black uppercase tracking-wider text-emerald-600 whitespace-nowrap shrink-0">
                        {record.status}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500">No audit records available.</p>
              )
            ) : (
              <div className="space-y-2">
                {Object.entries(health).map(([key, value]) => (
                  <div key={key} className="py-2 border-b border-slate-100 last:border-0 flex items-center justify-between gap-3">
                    <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">{key}</span>
                    <span className="text-xs font-extrabold text-slate-900 break-all text-right">
                      {typeof value === "object" ? JSON.stringify(value) : String(value)}
                    </span>
                  </div>
                ))}
                {Object.keys(health).length === 0 && (
                  <p className="text-xs text-slate-500">No infrastructure telemetry available.</p>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {toastMsg && (
        <div className="fixed top-6 right-4 sm:right-8 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-xl shadow-lg text-xs font-bold">
          {toastMsg}
        </div>
      )}

      {showConsoleModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-slate-900 text-slate-100 rounded-2xl w-full max-w-2xl border border-slate-700 shadow-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Terminal className="w-4 h-4 text-emerald-400" />
                <h3 className="text-xs font-bold uppercase tracking-wider">Live Telemetry Console</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowConsoleModal(false)}
                className="w-7 h-7 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 font-mono text-[11px] max-h-72 overflow-y-auto text-slate-400">
              {audits.length > 0 ? (
                audits.slice(0, 20).map((record) => (
                  <p key={record.id} className="py-1 break-all">{auditLine(record)}</p>
                ))
              ) : (
                <div className="py-8 text-center">
                  <p className="font-sans text-sm font-bold text-slate-100">No console output</p>
                  <p className="font-sans text-[11px] text-slate-500 mt-0.5">
                    Console events will appear here once available.
                  </p>
                </div>
              )}
            </div>
            <div className="px-4 py-3 border-t border-slate-800 flex justify-end">
              <button
                type="button"
                onClick={() => setShowConsoleModal(false)}
                className="px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white cursor-pointer"
              >
                Close Console
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
