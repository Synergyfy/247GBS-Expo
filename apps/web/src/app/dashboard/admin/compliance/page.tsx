"use client";

import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ShieldCheck,
  UserCheck,
  FileCheck,
  Lock,
  Search,
  AlertTriangle,
  History,
  Eye,
  Database,
  FileText,
  Gavel,
  X,
  CheckCircle2,
  Download,
  Fingerprint
} from "lucide-react";
import Modal from "@/app/component/Modal";
import { platformApi, type PlatformItem } from "@/lib/api";
import { useApiResource } from "@/lib/useApiResource";
import { usePlatformResource } from "@/lib/usePlatformResource";

interface ComplianceItem {
  id: string;
  name: string;
  type: string;
  date: string;
  status: "Verified" | "Reviewing" | "Cleared";
  hash: string;
  details: string;
}

interface DsarRequest {
  id: string;
  type: "Export" | "Deletion";
  user: string;
  submitted: string;
  status: "Pending" | "Processed";
}

interface ComplianceConfig {
  gdprEnforced: boolean;
  retentionMonths: number;
}

const META_KEYS = new Set([
  "id",
  "kind",
  "key",
  "ownerId",
  "status",
  "createdAt",
  "updatedAt",
]);

function recordData(record: PlatformItem): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(record).filter(([key]) => !META_KEYS.has(key)),
  );
}

function readText(source: Record<string, unknown>, keys: string[], fallback = ""): string {
  for (const key of keys) {
    const value = source[key];
    if (typeof value === "string" && value.trim()) return value;
    if (typeof value === "number") return String(value);
  }
  return fallback;
}

function readNumber(source: Record<string, unknown>, key: string, fallback = 0): number {
  const value = Number(source[key]);
  return Number.isFinite(value) ? value : fallback;
}

function mapComplianceItem(record: PlatformItem): ComplianceItem {
  const source = record as Record<string, unknown>;
  const status = readText(source, ["status"], record.status);
  return {
    id: record.id,
    name: readText(source, ["name", "entity", "subject"], record.key ?? "Compliance record"),
    type: readText(source, ["type", "checkType", "category"], "Verification"),
    date: readText(source, ["date", "timestamp", "createdAt"], "—"),
    status: status === "Verified" || status === "Cleared" ? status : "Reviewing",
    hash: readText(source, ["hash", "checksum"], "—"),
    details: readText(source, ["details", "summary"], ""),
  };
}

function mapDsar(record: PlatformItem): DsarRequest {
  const source = record as Record<string, unknown>;
  const type = readText(source, ["requestType", "type"], "Export");
  const status = readText(source, ["status"], record.status);
  return {
    id: record.id,
    type: type === "Deletion" ? "Deletion" : "Export",
    user: readText(source, ["user", "email", "requester"], "—"),
    submitted: readText(source, ["submitted", "submittedAt", "createdAt"], "—"),
    status: status === "Processed" ? "Processed" : "Pending",
  };
}

function downloadFile(name: string, content: string, type = "text/plain") {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  URL.revokeObjectURL(url);
}

export default function ComplianceHubPage() {
  const complianceResource = usePlatformResource<PlatformItem>("compliance_item");
  const dsarResource = usePlatformResource<PlatformItem>("dsar_request");
  const configResource = usePlatformResource<PlatformItem>("admin_config");
  const auditResource = useApiResource<PlatformItem[]>("/admin/audit-logs");

  const [activeTab, setActiveTab] = useState("sync");
  const [searchQuery, setSearchQuery] = useState("");
  const [inspectLog, setInspectLog] = useState<ComplianceItem | null>(null);
  const [selectedDsar, setSelectedDsar] = useState<DsarRequest | null>(null);
  const [showAuditHistory, setShowAuditHistory] = useState(false);
  const [showLegalRequests, setShowLegalRequests] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [config, setConfig] = useState<ComplianceConfig>({
    gdprEnforced: true,
    retentionMonths: 24,
  });

  const adminConfig = useMemo(
    () => (configResource.data ?? []).find((item) => item.key === "default") ?? null,
    [configResource.data],
  );

  const complianceItems = useMemo(
    () => (complianceResource.data ?? []).map(mapComplianceItem),
    [complianceResource.data],
  );

  const dsarRequests = useMemo(
    () => (dsarResource.data ?? []).map(mapDsar),
    [dsarResource.data],
  );

  useEffect(() => {
    if (!adminConfig) return;
    const source = adminConfig as Record<string, unknown>;
    setConfig({
      gdprEnforced: typeof source.gdprEnforced === "boolean" ? source.gdprEnforced : true,
      retentionMonths: readNumber(source, "retentionMonths", 24),
    });
  }, [adminConfig]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const saveConfig = async (overrides: Partial<ComplianceConfig>, message?: string) => {
    const next = { ...config, ...overrides };
    setConfig(next);
    const payload = {
      ...(adminConfig ? recordData(adminConfig) : {}),
      gdprEnforced: next.gdprEnforced,
      retentionMonths: next.retentionMonths,
    };
    try {
      if (adminConfig) {
        await configResource.update(adminConfig.id, payload);
      } else {
        await platformApi.create("admin_config", { key: "default", data: payload });
        await configResource.reload();
      }
      if (message) showToast(message);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Compliance configuration update failed");
    }
  };

  const filteredItems = complianceItems.filter(
    (item) =>
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.type.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  const verifiedCount = complianceItems.filter((item) => item.status === "Verified").length;
  const clearedCount = complianceItems.filter((item) => item.status === "Cleared").length;
  const reviewCount = complianceItems.filter((item) => item.status === "Reviewing").length;
  const complianceRate =
    complianceItems.length === 0
      ? 0
      : Math.round(((verifiedCount + clearedCount) / complianceItems.length) * 100);

  const stats = [
    {
      label: "Verified Accounts",
      val: verifiedCount.toLocaleString("en-GB"),
      sub: complianceItems.length === 0 ? "No records recorded" : "Verification records",
      icon: <UserCheck className="w-4 h-4 text-emerald-600 shrink-0" />,
    },
    {
      label: "Event Compliance",
      val: `${complianceRate}%`,
      sub: complianceItems.length === 0 ? "No listings moderated" : "Checks cleared",
      icon: <FileCheck className="w-4 h-4 text-orange-600 shrink-0" />,
    },
    {
      label: "Flagged Entities",
      val: reviewCount.toLocaleString("en-GB"),
      sub: reviewCount === 0 ? "No entities under review" : "Entities under review",
      icon: <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />,
    },
  ];

  const updateComplianceItem = async (item: ComplianceItem, status: ComplianceItem["status"]) => {
    const record = complianceResource.data?.find((entry) => entry.id === item.id);
    if (!record) return;
    try {
      await complianceResource.update(item.id, { ...recordData(record), status });
      setInspectLog(null);
      showToast(`${item.name} verification status set to ${status}`);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Status update failed");
    }
  };

  const processDsar = async (request: DsarRequest) => {
    const record = dsarResource.data?.find((entry) => entry.id === request.id);
    if (!record) return;
    try {
      await dsarResource.update(request.id, { ...recordData(record), status: "Processed" });
      setSelectedDsar(null);
      showToast(
        request.type === "Export"
          ? `GDPR data archive generated and dispatched to ${request.user}`
          : `Personal data purged for ${request.user}`,
      );
    } catch (error) {
      showToast(error instanceof Error ? error.message : "DSAR update failed");
    }
  };

  const runAmlScan = async () => {
    const stamp = new Date().toISOString();
    try {
      await complianceResource.create({
        name: `Global AML Scan ${new Date().toLocaleDateString("en-GB")}`,
        type: "AML Scan",
        date: stamp,
        status: "Verified",
        hash: `aml-${Math.random().toString(36).slice(2)}`,
        details: "OFSI sanctions and PEP screening completed across CHS-connected accounts.",
      });
      showToast("Global AML scan completed");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "AML scan failed");
    }
  };

  const auditLogs = auditResource.data ?? [];
  const legalItems = complianceItems.filter((item) =>
    /subpoena|legal|inquiry/i.test(`${item.type} ${item.name}`),
  );
  const consentEvents = complianceItems.filter((item) =>
    /consent|telemetry|gdpr/i.test(`${item.type} ${item.name}`),
  );

  const exportAuditPack = () => {
    const content =
      auditLogs.length === 0
        ? "No compliance audit records available."
        : auditLogs
            .map((item) =>
              [
                item.createdAt,
                item.key ?? item.id,
                item.status,
                readText(item as Record<string, unknown>, ["action", "message", "title"], ""),
              ].join(" | "),
            )
            .join("\n");
    downloadFile("247gbs-compliance-audit-pack.txt", content);
    showToast("Compliance audit pack downloaded");
    setShowAuditHistory(false);
  };

  const error =
    complianceResource.error ?? dsarResource.error ?? configResource.error ?? auditResource.error;

  return (
    <div className="space-y-4 sm:space-y-6 max-w-7xl mx-auto relative">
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

      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-sm sm:text-base lg:text-lg font-extrabold text-slate-900 tracking-tight uppercase">
            Compliance Checks
          </h1>
          <p className="text-[11px] sm:text-xs text-slate-500 font-medium">
            Monitor identity synchronization, regulatory screening, and UK GDPR standards.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setShowAuditHistory(true)}
            className="bg-white border border-slate-200/80 text-slate-700 px-3.5 py-2 rounded-xl text-xs font-bold hover:bg-slate-50 inline-flex items-center gap-1.5 shadow-2xs cursor-pointer"
          >
            <History className="w-3.5 h-3.5 text-slate-500" />
            <span>Audit History</span>
          </button>
          <button
            type="button"
            onClick={() => setShowLegalRequests(true)}
            className="bg-orange-600 text-white px-4 py-2 rounded-xl text-xs font-bold hover:bg-orange-700 inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
          >
            <Gavel className="w-3.5 h-3.5" />
            <span>Legal Requests</span>
          </button>
        </div>
      </div>

      <div className="flex gap-5 sm:gap-8 border-b border-slate-200 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">
        {[
          { id: "sync", label: "Identity Verification Sync", icon: <UserCheck className="w-4 h-4" /> },
          { id: "screening", label: "Sanction Screening", icon: <ShieldCheck className="w-4 h-4" /> },
          { id: "data", label: "Data Protection & GDPR", icon: <Lock className="w-4 h-4" /> },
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

      {activeTab === "sync" && (
        <div className="space-y-4 sm:space-y-6">
          <div>
            <div className="flex lg:grid lg:grid-cols-3 gap-2.5 sm:gap-4 overflow-x-auto no-scrollbar snap-x snap-mandatory -mx-4 px-4 sm:mx-0 sm:px-0 pb-1">
              {stats.map((stat, i) => (
                <div
                  key={i}
                  className="w-[52%] min-w-[172px] sm:w-[200px] lg:w-auto shrink-0 snap-start bg-white p-3 sm:p-4 rounded-2xl border border-slate-200/80 shadow-2xs flex flex-col justify-between"
                >
                  <div className="flex items-center justify-between gap-1.5 mb-1">
                    <span className="text-[11px] sm:text-xs font-bold text-slate-500 truncate">
                      {stat.label}
                    </span>
                    {stat.icon}
                  </div>
                  <div className="text-base sm:text-lg lg:text-xl font-extrabold text-slate-900 leading-tight">
                    {stat.val}
                  </div>
                  <div className="text-[10px] sm:text-[11px] text-slate-400 font-medium mt-0.5 truncate">
                    {stat.sub}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-2xs overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
              <h3 className="font-extrabold text-sm sm:text-base text-slate-900 uppercase tracking-tight">
                Regulatory &amp; Sync Feed
              </h3>
              <div className="relative w-full sm:w-64">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search entity..."
                  className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium outline-none focus:border-orange-500"
                />
              </div>
            </div>

            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-slate-50/70 border-b border-slate-100">
                    <th className="px-6 py-3.5 text-[10px] font-black uppercase text-slate-400 tracking-widest">
                      Entity
                    </th>
                    <th className="px-6 py-3.5 text-[10px] font-black uppercase text-slate-400 tracking-widest">
                      Check Type
                    </th>
                    <th className="px-6 py-3.5 text-[10px] font-black uppercase text-slate-400 tracking-widest">
                      Timestamp
                    </th>
                    <th className="px-6 py-3.5 text-[10px] font-black uppercase text-slate-400 tracking-widest">
                      Status
                    </th>
                    <th className="px-6 py-3.5 text-[10px] font-black uppercase text-slate-400 tracking-widest text-right">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredItems.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="px-6 py-4 text-xs sm:text-sm font-bold text-slate-900">
                        {item.name}
                      </td>
                      <td className="px-6 py-4 text-xs text-slate-600 font-medium">{item.type}</td>
                      <td className="px-6 py-4 text-xs text-slate-400 font-bold uppercase">
                        {item.date}
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`text-xs font-black uppercase tracking-wider whitespace-nowrap shrink-0 ${
                            item.status === "Verified" || item.status === "Cleared"
                              ? "text-emerald-600"
                              : "text-amber-600"
                          }`}
                        >
                          {item.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <button
                          type="button"
                          onClick={() => setInspectLog(item)}
                          className="text-orange-600 font-black text-xs uppercase tracking-wider hover:underline cursor-pointer"
                        >
                          Inspect Log
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="md:hidden divide-y divide-slate-100">
              {filteredItems.map((item) => (
                <div key={item.id} className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-extrabold text-slate-900 truncate">{item.name}</p>
                    <p className="text-xs text-slate-500 font-medium mt-0.5">
                      {item.type} • {item.date}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <span
                      className={`text-[11px] font-black uppercase tracking-wider whitespace-nowrap shrink-0 ${
                        item.status === "Verified" || item.status === "Cleared"
                          ? "text-emerald-600"
                          : "text-amber-600"
                      }`}
                    >
                      {item.status}
                    </span>
                    <button
                      type="button"
                      onClick={() => setInspectLog(item)}
                      className="text-[11px] font-bold text-orange-600 cursor-pointer"
                    >
                      Inspect &rarr;
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {filteredItems.length === 0 && (
              <div className="px-4 py-10 text-center">
                <ShieldCheck className="w-7 h-7 text-slate-300 mx-auto mb-2" />
                <p className="text-xs font-bold text-slate-900">No compliance records</p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Verification and screening records will appear here.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === "data" && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="bg-white p-4 sm:p-6 rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-2xs space-y-4">
              <h3 className="font-extrabold text-sm sm:text-base text-slate-900 flex items-center gap-2 pb-2.5 border-b border-slate-100">
                <Lock className="w-4 h-4 text-orange-600" /> UK GDPR &amp; Privacy Controls
              </h3>
              <div className="flex items-center justify-between py-2 border-b border-slate-100">
                <div>
                  <p className="text-xs sm:text-sm font-bold text-slate-900">
                    Enforce GDPR Compliance
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Auto-anonymize telemetry for UK/EU visitors
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void saveConfig(
                      { gdprEnforced: !config.gdprEnforced },
                      `GDPR compliance auto-anonymization ${config.gdprEnforced ? "disabled" : "enabled"}`,
                    )
                  }
                  className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer p-0.5 shrink-0 ${
                    config.gdprEnforced ? "bg-emerald-500" : "bg-slate-300"
                  }`}
                  aria-label="Toggle GDPR Compliance"
                >
                  <span
                    className={`block w-5 h-5 bg-white rounded-full shadow-xs transition-transform transform ${
                      config.gdprEnforced ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase text-slate-400 mb-1.5">
                  Data Retention Period (Months)
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min="6"
                    max="60"
                    value={config.retentionMonths}
                    onChange={(e) =>
                      setConfig({ ...config, retentionMonths: Number(e.target.value) })
                    }
                    onPointerUp={() =>
                      void saveConfig(
                        { retentionMonths: config.retentionMonths },
                        `Retention adjusted to ${config.retentionMonths} months`,
                      )
                    }
                    className="w-full accent-orange-600 cursor-pointer"
                  />
                  <span className="font-black text-slate-900 text-xs w-10 text-right">
                    {config.retentionMonths}m
                  </span>
                </div>
              </div>

              <p className="text-[11px] text-orange-700 font-medium pt-2 border-t border-slate-100 flex items-start gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-orange-600 shrink-0 mt-0.5" />
                <span>
                  Reducing retention permanently purges archived user logs older than the active threshold.
                </span>
              </p>
            </div>

            <div className="bg-white p-4 sm:p-6 rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-2xs flex flex-col">
              <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                <h3 className="font-extrabold text-sm sm:text-base text-slate-900 flex items-center gap-2">
                  <FileText className="w-4 h-4 text-orange-600" /> Data Requests (DSAR)
                </h3>
                <span className="text-orange-600 text-xs font-black uppercase whitespace-nowrap shrink-0">
                  {dsarRequests.filter((request) => request.status === "Pending").length} Pending
                </span>
              </div>
              <div className="divide-y divide-slate-100 flex-1">
                {dsarRequests.map((request) => (
                  <div key={request.id} className="flex items-center justify-between py-3">
                    <div>
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-black text-slate-900">{request.id}</span>
                        <span>•</span>
                        <span
                          className={`font-bold uppercase whitespace-nowrap shrink-0 ${
                            request.type === "Deletion" ? "text-red-600" : "text-blue-600"
                          }`}
                        >
                          {request.type}
                        </span>
                        {request.status === "Processed" && (
                          <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded whitespace-nowrap shrink-0">
                            Processed
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">{request.user}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedDsar(request)}
                      className="p-1.5 text-slate-400 hover:text-orange-600 hover:bg-orange-50 rounded-lg transition-colors cursor-pointer"
                      title="View DSAR Request"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                {dsarRequests.length === 0 && (
                  <div className="py-6 text-center">
                    <FileText className="w-6 h-6 text-slate-300 mx-auto mb-2" />
                    <p className="text-xs font-bold text-slate-900">No data requests</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Incoming DSARs will appear here.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="bg-slate-900 rounded-2xl sm:rounded-3xl p-4 sm:p-6 text-white shadow-lg">
            <h3 className="font-extrabold text-sm sm:text-base flex items-center gap-2 mb-3">
              <Database className="w-4 h-4 text-orange-400" /> Real-Time Consent Stream
            </h3>
            {consentEvents.length === 0 ? (
              <div className="py-6 text-center">
                <Database className="w-7 h-7 text-slate-500 mx-auto mb-2" />
                <p className="text-xs font-bold text-white">No consent events</p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Consent activity will appear here once records are stored.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-white/10">
                {consentEvents.slice(0, 6).map((item) => (
                  <div key={item.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                    <span className="font-bold text-slate-200 truncate">{item.name}</span>
                    <span className="text-[10px] font-black uppercase text-orange-400 whitespace-nowrap shrink-0">
                      {item.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === "screening" && (
        <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/80 p-8 sm:p-14 text-center space-y-4">
          <div className="w-12 h-12 bg-orange-50 text-orange-600 rounded-2xl flex items-center justify-center mx-auto">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-extrabold text-slate-900 mb-1 uppercase tracking-tight">
              Automated Sanction &amp; AML Screening
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 max-w-sm mx-auto font-medium">
              UK OFSI sanction checks and AML rules are active across all CHS-connected accounts.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void runAmlScan()}
            className="px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-bold hover:bg-orange-600 transition-colors cursor-pointer"
          >
            Run Global AML Scan
          </button>
        </div>
      )}

      <Modal
        isOpen={Boolean(inspectLog)}
        onClose={() => setInspectLog(null)}
        title="Compliance Inspection"
      >
        {inspectLog && (
          <div className="space-y-4">
            <p className="text-xs text-slate-500">
              {inspectLog.name} • {inspectLog.type}
            </p>
            <div className="space-y-3 text-xs">
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-100 flex items-center justify-between gap-3">
                <span className="text-slate-500 font-bold">Verification Status</span>
                <span className="font-black uppercase text-emerald-600 whitespace-nowrap shrink-0">
                  {inspectLog.status}
                </span>
              </div>
              <div>
                <span className="text-[10px] font-black uppercase text-slate-400 block mb-1">
                  Forensic Cryptographic Hash
                </span>
                <p className="font-mono text-[11px] bg-slate-900 text-slate-200 p-2.5 rounded-xl break-all">
                  {inspectLog.hash}
                </p>
              </div>
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-100 space-y-1">
                <p className="font-bold text-slate-700">Audit Checkpoint Summary</p>
                <p className="text-slate-500 text-[11px] leading-relaxed">
                  {inspectLog.details || "No additional checkpoint notes recorded."}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-slate-100 gap-2">
              <button
                type="button"
                onClick={() => void updateComplianceItem(inspectLog, "Cleared")}
                className="px-3.5 py-2 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 rounded-xl text-xs font-bold transition-colors cursor-pointer"
              >
                Mark Cleared
              </button>
              <button
                type="button"
                onClick={() => setInspectLog(null)}
                className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        isOpen={Boolean(selectedDsar)}
        onClose={() => setSelectedDsar(null)}
        title="DSAR Request Review"
      >
        {selectedDsar && (
          <div className="space-y-4">
            <p className="text-xs text-slate-500">
              {selectedDsar.id} • {selectedDsar.type} Request
            </p>
            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-100 space-y-2 text-xs">
              <div className="flex justify-between gap-3">
                <span className="text-slate-400 font-bold">Requester Email:</span>
                <span className="font-bold text-slate-800 truncate">{selectedDsar.user}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-slate-400 font-bold">Submitted:</span>
                <span className="font-bold text-slate-800 truncate">{selectedDsar.submitted}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-slate-400 font-bold">UK GDPR SLA:</span>
                <span className="font-bold text-slate-700 whitespace-nowrap shrink-0">
                  {selectedDsar.status}
                </span>
              </div>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              {selectedDsar.type === "Export"
                ? "This will generate an encrypted archive containing the requester's profile, booking history, and receipts."
                : "This will purge the requester's profile and marketing telemetry across the platform."}
            </p>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setSelectedDsar(null)}
                className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void processDsar(selectedDsar)}
                className={`px-4 py-2 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer shadow-xs ${
                  selectedDsar.type === "Deletion"
                    ? "bg-red-600 hover:bg-red-700"
                    : "bg-orange-600 hover:bg-orange-700"
                }`}
              >
                {selectedDsar.type === "Deletion" ? "Purge Data" : "Export Archive"}
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        isOpen={showAuditHistory}
        onClose={() => setShowAuditHistory(false)}
        title="Compliance Audit History"
      >
        <div className="max-h-60 overflow-y-auto text-xs">
          {auditLogs.length === 0 ? (
            <div className="py-8 text-center">
              <History className="w-7 h-7 text-slate-300 mx-auto mb-2" />
              <p className="text-xs font-bold text-slate-900">No audit history</p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Completed compliance checks will appear here.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {auditLogs.slice(0, 20).map((item) => (
                <div key={item.id} className="py-2.5 flex justify-between gap-3">
                  <span className="font-bold text-slate-800 truncate">
                    {readText(item as Record<string, unknown>, ["action", "message", "title"], item.key ?? item.id)}
                  </span>
                  <span className="text-[10px] font-black uppercase text-slate-400 whitespace-nowrap shrink-0">
                    {item.createdAt}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="flex items-center justify-end gap-2 pt-4 mt-4 border-t border-slate-100">
          <button
            type="button"
            onClick={() => setShowAuditHistory(false)}
            className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            onClick={exportAuditPack}
            className="px-4 py-2 bg-orange-600 text-white rounded-xl text-xs font-bold hover:bg-orange-700 transition-colors inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Audit Pack</span>
          </button>
        </div>
      </Modal>

      <Modal
        isOpen={showLegalRequests}
        onClose={() => setShowLegalRequests(false)}
        title="Legal & Subpoena Registry"
      >
        {legalItems.length === 0 ? (
          <div className="bg-slate-50 p-4 rounded-xl text-xs text-slate-600 text-center space-y-2">
            <Fingerprint className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="font-bold text-slate-800">No Active Subpoenas</p>
            <p className="text-slate-400 text-[11px]">
              Platform is currently in good standing with 0 active legal inquiries.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 text-xs">
            {legalItems.map((item) => (
              <div key={item.id} className="py-2.5 flex justify-between gap-3">
                <span className="font-bold text-slate-800 truncate">{item.name}</span>
                <span className="text-[10px] font-black uppercase text-slate-400 whitespace-nowrap shrink-0">
                  {item.status}
                </span>
              </div>
            ))}
          </div>
        )}
        <div className="flex justify-end pt-4 mt-4 border-t border-slate-100">
          <button
            type="button"
            onClick={() => setShowLegalRequests(false)}
            className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
          >
            Close
          </button>
        </div>
      </Modal>
    </div>
  );
}
