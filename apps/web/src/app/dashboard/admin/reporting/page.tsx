"use client";

import { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Download,
  ShieldCheck,
  Briefcase,
  PieChart,
  Search,
  CheckCircle2,
  X,
  FileText
} from "lucide-react";
import { useApiResource } from "@/lib/useApiResource";
import type { PlatformItem } from "@/lib/api";

interface ReportPackage {
  id: string;
  name: string;
  type: string;
  period: string;
  status: string;
  url: string;
  content: string;
}

function readText(source: Record<string, unknown>, keys: string[], fallback = ""): string {
  for (const key of keys) {
    const value = source[key];
    if (typeof value === "string" && value.trim()) return value;
    if (typeof value === "number") return String(value);
  }
  return fallback;
}

function mapReport(record: PlatformItem): ReportPackage {
  const source = record as Record<string, unknown>;
  return {
    id: record.id,
    name: readText(source, ["name", "title"], record.key ?? "Untitled report"),
    type: readText(source, ["type", "category"], "Internal"),
    period: readText(source, ["period", "periodLabel"], "—"),
    status: readText(source, ["status"], record.status ?? "Ready"),
    url: readText(source, ["url", "fileUrl", "downloadUrl"]),
    content: readText(source, ["content", "summary", "body"], "No report content stored."),
  };
}

function downloadBlob(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export default function ReportingHubPage() {
  const reportsResource = useApiResource<PlatformItem[]>("/admin/reports");
  const [activeTab, setActiveTab] = useState("internal");
  const [searchQuery, setSearchQuery] = useState("");
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const reports = useMemo(
    () => (reportsResource.data ?? []).map(mapReport),
    [reportsResource.data],
  );

  const internalReports = useMemo(
    () => reports.filter((report) => report.type.toLowerCase() !== "external"),
    [reports],
  );

  const filteredPackages = useMemo(
    () => reports.filter(
      (report) =>
        report.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        report.type.toLowerCase().includes(searchQuery.toLowerCase()),
    ),
    [reports, searchQuery],
  );

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handleDownloadReport = (report: ReportPackage) => {
    const filename = `${report.name.toLowerCase().replace(/[^a-z0-9]+/g, "_")}_${report.id}.txt`;
    if (report.url) {
      window.open(report.url, "_blank", "noopener,noreferrer");
      return;
    }
    downloadBlob(filename, `${report.name}\n\n${report.content}`, "text/plain;charset=utf-8");
    showToast(`${report.name} downloaded`);
  };

  const handleExportAll = () => {
    if (reports.length === 0) {
      showToast("No reports available to export");
      return;
    }
    downloadBlob(
      `247GBS-reporting-bundle-${Date.now()}.json`,
      JSON.stringify(reports, null, 2),
      "application/json",
    );
    showToast("Reporting bundle downloaded");
  };

  const internalCards = [
    {
      title: "Revenue & Escrow Summary",
      match: "revenue",
      badge: "Updated from records",
      icon: PieChart,
      status: `${internalReports.filter((r) => r.name.toLowerCase().includes("revenue") || r.type.toLowerCase().includes("revenue")).length} reports`,
    },
    {
      title: "Risk & Fraud Report",
      match: "risk",
      badge: "Live records",
      icon: ShieldCheck,
      status: `${internalReports.filter((r) => r.name.toLowerCase().includes("risk") || r.type.toLowerCase().includes("risk")).length} reports`,
    },
    {
      title: "Compliance & SLA Adherence",
      match: "compliance",
      badge: "SLA records",
      icon: Briefcase,
      status: `${internalReports.filter((r) => r.name.toLowerCase().includes("compliance") || r.type.toLowerCase().includes("compliance")).length} reports`,
    },
  ];

  return (
    <div className="max-w-7xl mx-auto space-y-5 sm:space-y-6 relative">
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, x: 50, scale: 0.95 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 30, scale: 0.95 }}
            transition={{ type: "spring", stiffness: 350, damping: 25 }}
            className="fixed top-20 sm:top-24 right-4 sm:right-6 z-[9999] bg-slate-900/95 backdrop-blur-md text-white px-3 py-2 rounded-xl shadow-xl border border-white/10 flex items-center gap-2.5 max-w-xs sm:max-w-sm pointer-events-auto"
          >
            <div className="w-5 h-5 rounded-lg bg-orange-600 flex items-center justify-center shrink-0 text-white">
              <CheckCircle2 className="w-3 h-3" />
            </div>
            <p className="text-[11px] sm:text-xs font-semibold flex-1 leading-tight">{toastMessage}</p>
            <button
              type="button"
              onClick={() => setToastMessage(null)}
              className="text-slate-400 hover:text-white p-0.5 rounded cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-sm sm:text-base lg:text-lg font-extrabold text-slate-900 tracking-tight uppercase">
            Global Reporting
          </h1>
          <p className="text-[11px] sm:text-xs text-slate-500 font-medium">
            Regulatory output, internal performance metrics, and compliance audit packages.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportAll}
          className="px-4 py-2.5 bg-slate-900 text-white rounded-xl font-bold text-xs hover:bg-orange-600 transition-all inline-flex items-center gap-1.5 shadow-sm w-fit shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export All Data</span>
        </button>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 pb-1">
        <button
          type="button"
          onClick={() => setActiveTab("internal")}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
            activeTab === "internal"
              ? "bg-orange-600 text-white shadow-xs"
              : "bg-white border border-slate-200/80 text-slate-600 hover:bg-slate-50"
          }`}
        >
          Internal Reports
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("external")}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
            activeTab === "external"
              ? "bg-orange-600 text-white shadow-xs"
              : "bg-white border border-slate-200/80 text-slate-600 hover:bg-slate-50"
          }`}
        >
          External & Regulatory
        </button>
      </div>

      {reportsResource.error && (
        <p className="text-xs font-bold text-red-600">{reportsResource.error}</p>
      )}

      <div>
        {activeTab === "internal" && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
            {internalCards.map((card) => {
              const Icon = card.icon;
              const matches = internalReports.filter(
                (report) =>
                  report.name.toLowerCase().includes(card.match) ||
                  report.type.toLowerCase().includes(card.match),
              );
              return (
                <div
                  key={card.title}
                  className="bg-white p-4 sm:p-6 rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-2xs flex flex-col justify-between space-y-4"
                >
                  <div>
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-[10px] font-black uppercase tracking-wider text-orange-600 whitespace-nowrap shrink-0">
                        {card.badge}
                      </span>
                      <Icon className="w-4 h-4 text-orange-600 shrink-0" />
                    </div>
                    <h3 className="font-extrabold text-sm sm:text-base text-slate-900">
                      {card.title}
                    </h3>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                      {card.status} stored in the reporting registry.
                    </p>
                  </div>
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <span className="text-xs font-black text-slate-900 whitespace-nowrap shrink-0">
                      {matches.length} report{matches.length === 1 ? "" : "s"}
                    </span>
                    {matches[0] ? (
                      <button
                        type="button"
                        onClick={() => handleDownloadReport(matches[0])}
                        className="text-xs font-black text-orange-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" /> Download
                      </button>
                    ) : (
                      <span className="text-[11px] font-bold text-slate-400">No file yet</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {activeTab === "external" && (
          <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-2xs overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
              <h3 className="font-extrabold text-sm sm:text-base text-slate-900 uppercase tracking-tight">
                Regulator & Tax Packages
              </h3>
              <div className="relative w-full sm:w-64">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search filings..."
                  className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium outline-none focus:border-orange-500"
                />
              </div>
            </div>

            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-slate-50/80 border-b border-slate-100">
                    <th className="px-6 py-3.5 text-[10px] font-black uppercase text-slate-400 tracking-widest">Package Name</th>
                    <th className="px-6 py-3.5 text-[10px] font-black uppercase text-slate-400 tracking-widest">Type</th>
                    <th className="px-6 py-3.5 text-[10px] font-black uppercase text-slate-400 tracking-widest">Period</th>
                    <th className="px-6 py-3.5 text-[10px] font-black uppercase text-slate-400 tracking-widest">Status</th>
                    <th className="px-6 py-3.5 text-[10px] font-black uppercase text-slate-400 tracking-widest text-right">Download</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredPackages.map((pkg) => (
                    <tr key={pkg.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="px-6 py-4">
                        <span className="text-xs sm:text-sm font-bold text-slate-900">{pkg.name}</span>
                      </td>
                      <td className="px-6 py-4 text-xs font-bold text-slate-500 uppercase">{pkg.type}</td>
                      <td className="px-6 py-4 text-xs font-medium text-slate-500">{pkg.period}</td>
                      <td className="px-6 py-4">
                        <span className="text-[11px] font-black uppercase tracking-wider text-emerald-600 whitespace-nowrap shrink-0">
                          {pkg.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleDownloadReport(pkg)}
                          className="p-1.5 text-slate-400 hover:text-orange-600 transition-colors cursor-pointer"
                          title={`Download ${pkg.name}`}
                        >
                          <Download className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="md:hidden divide-y divide-slate-100">
              {filteredPackages.map((pkg) => (
                <div key={pkg.id} className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-extrabold text-sm text-slate-900 truncate">{pkg.name}</p>
                    <p className="text-xs text-slate-500 font-medium">
                      {pkg.type} • {pkg.period}
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <span className="text-[10px] font-black uppercase tracking-wider text-emerald-600 whitespace-nowrap shrink-0">
                      {pkg.status}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDownloadReport(pkg)}
                      className="p-1.5 bg-slate-100 rounded-lg text-slate-600 hover:text-orange-600 cursor-pointer"
                      aria-label="Download"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {filteredPackages.length === 0 && (
              <div className="px-4 py-12 text-center">
                <FileText className="w-7 h-7 text-slate-300 mx-auto mb-2" />
                <p className="text-sm font-bold text-slate-900">No report packages</p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {reportsResource.loading
                    ? "Loading reporting records..."
                    : "Generated filings and audit packs will appear here."}
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
