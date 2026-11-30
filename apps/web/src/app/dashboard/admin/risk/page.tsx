"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  AlertTriangle,
  Zap,
  Activity,
  UserX,
  TrendingDown,
  Target,
  X,
  CheckCircle2,
  Lock,
  Sliders,
  ShieldAlert
} from "lucide-react";
import Modal from "@/app/component/Modal";
import { platformApi, type PlatformItem } from "@/lib/api";
import { usePlatformResource } from "@/lib/usePlatformResource";

interface Anomaly {
  id: string;
  title: string;
  desc: string;
  priority: "Critical" | "High" | "Medium";
  type: string;
  time: string;
  ip: string;
  user: string;
  status: string;
  blockedAmount: number;
}

interface RiskConfig {
  velocityLimit: number;
  maxFailures: number;
  velocityRules: boolean;
  ipBlacklisting: boolean;
  deviceFingerprinting: boolean;
  emergencyLock: boolean;
  businessScore: number;
  purchaseScore: number;
  settlementScore: number;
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

function readNumber(
  source: Record<string, unknown>,
  keys: string | string[],
  fallback = 0,
): number {
  const candidates = Array.isArray(keys) ? keys : [keys];
  for (const key of candidates) {
    const value = Number(source[key]);
    if (Number.isFinite(value)) return value;
  }
  return fallback;
}

function readBool(source: Record<string, unknown>, key: string, fallback = false): boolean {
  return typeof source[key] === "boolean" ? (source[key] as boolean) : fallback;
}

function mapAnomaly(record: PlatformItem): Anomaly {
  const source = record as Record<string, unknown>;
  const priority = readText(source, ["priority"], "Medium");
  return {
    id: record.id,
    title: readText(source, ["title"], record.key ?? "Risk anomaly"),
    desc: readText(source, ["description", "desc", "message"], ""),
    priority: priority === "Critical" || priority === "High" ? priority : "Medium",
    type: readText(source, ["type", "category"], "Anomaly"),
    time: readText(source, ["time", "detectedAt", "createdAt"], "—"),
    ip: readText(source, ["ip", "ipAddress"], "—"),
    user: readText(source, ["user", "subject", "email"], "—"),
    status: readText(source, ["status"], record.status),
    blockedAmount: readNumber(source, ["blockedAmount", "protectedAmount"]),
  };
}

export default function RiskFraudPage() {
  const anomalyResource = usePlatformResource<PlatformItem>("risk_anomaly");
  const configResource = usePlatformResource<PlatformItem>("admin_config");

  const [activeTab, setActiveTab] = useState("monitor");
  const [investigateAnomaly, setInvestigateAnomaly] = useState<Anomaly | null>(null);
  const [showThresholds, setShowThresholds] = useState(false);
  const [showEmergencyLock, setShowEmergencyLock] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [form, setForm] = useState<RiskConfig>({
    velocityLimit: 15,
    maxFailures: 5,
    velocityRules: true,
    ipBlacklisting: true,
    deviceFingerprinting: true,
    emergencyLock: false,
    businessScore: 0,
    purchaseScore: 0,
    settlementScore: 0,
  });

  const adminConfig = useMemo(
    () => (configResource.data ?? []).find((item) => item.key === "default") ?? null,
    [configResource.data],
  );

  const anomalies = useMemo(
    () => (anomalyResource.data ?? []).map(mapAnomaly),
    [anomalyResource.data],
  );

  useEffect(() => {
    if (!adminConfig) return;
    const source = adminConfig as Record<string, unknown>;
    setForm({
      velocityLimit: readNumber(source, "velocityLimit", 15),
      maxFailures: readNumber(source, "maxFailures", 5),
      velocityRules: readBool(source, "velocityRules", true),
      ipBlacklisting: readBool(source, "ipBlacklisting", true),
      deviceFingerprinting: readBool(source, "deviceFingerprinting", true),
      emergencyLock: readBool(source, "emergencyLock"),
      businessScore: readNumber(source, "businessScore"),
      purchaseScore: readNumber(source, "purchaseScore"),
      settlementScore: readNumber(source, "settlementScore"),
    });
  }, [adminConfig]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const configPayload = (next: RiskConfig) => ({
    ...(adminConfig ? recordData(adminConfig) : {}),
    velocityLimit: next.velocityLimit,
    maxFailures: next.maxFailures,
    velocityRules: next.velocityRules,
    ipBlacklisting: next.ipBlacklisting,
    deviceFingerprinting: next.deviceFingerprinting,
    emergencyLock: next.emergencyLock,
    businessScore: next.businessScore,
    purchaseScore: next.purchaseScore,
    settlementScore: next.settlementScore,
  });

  const saveConfig = async (overrides: Partial<RiskConfig>, message?: string) => {
    const next = { ...form, ...overrides };
    setForm(next);
    try {
      if (adminConfig) {
        await configResource.update(adminConfig.id, configPayload(next));
      } else {
        await platformApi.create("admin_config", { key: "default", data: configPayload(next) });
        await configResource.reload();
      }
      if (message) showToast(message);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Risk configuration update failed");
    }
  };

  const activeAnomalies = anomalies.filter(
    (item) => item.status !== "Dismissed" && item.status !== "Frozen",
  );
  const velocityTriggers = anomalies.filter((item) =>
    item.type.toLowerCase().includes("velocity"),
  ).length;
  const blockedAttempts = anomalies.filter((item) => item.status === "Frozen").length;
  const protectedVolume = anomalies.reduce((sum, item) => sum + item.blockedAmount, 0);

  const kpiStats = [
    {
      label: "High Risk Events",
      value: activeAnomalies.length.toLocaleString("en-GB"),
      sub: activeAnomalies.length === 0 ? "No events flagged" : "Active incidents",
      icon: AlertTriangle,
      iconColor: "text-red-600",
    },
    {
      label: "Velocity Triggers",
      value: velocityTriggers.toLocaleString("en-GB"),
      sub: velocityTriggers === 0 ? "No rate limit hits" : "Rate limit hits",
      icon: Activity,
      iconColor: "text-orange-600",
    },
    {
      label: "Blocked Attempts",
      value: blockedAttempts.toLocaleString("en-GB"),
      sub: blockedAttempts === 0 ? "No attempts blocked" : "Accounts frozen",
      icon: UserX,
      iconColor: "text-slate-700",
    },
    {
      label: "Fraud Savings",
      value: `£${protectedVolume.toLocaleString("en-GB")}`,
      sub: protectedVolume === 0 ? "No protected volume" : "Protected volume",
      icon: TrendingDown,
      iconColor: "text-emerald-600",
    },
  ];

  const updateAnomaly = async (item: Anomaly, status: string, message: string) => {
    const record = anomalyResource.data?.find((entry) => entry.id === item.id);
    if (!record) return;
    try {
      await anomalyResource.update(item.id, { ...recordData(record), status });
      setInvestigateAnomaly(null);
      showToast(message);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Anomaly update failed");
    }
  };

  const handleFreezeUser = (item: Anomaly) =>
    void updateAnomaly(item, "Frozen", `Account ${item.user} frozen and blocked from ticketing`);

  const handleDismissAnomaly = (item: Anomaly) =>
    void updateAnomaly(item, "Dismissed", `Anomaly "${item.title}" dismissed as false positive`);

  const toggleEmergencyLock = () => {
    const next = !form.emergencyLock;
    void saveConfig(
      { emergencyLock: next },
      next
        ? "EMERGENCY SYSTEM FREEZE ACTIVATED: Outbound settlements halted"
        : "Emergency freeze lifted. Regular transactions restored.",
    );
    setShowEmergencyLock(false);
  };

  const error = anomalyResource.error ?? configResource.error;
  const rules = [
    { key: "velocityRules" as const, label: "Velocity Limits" },
    { key: "ipBlacklisting" as const, label: "IP Blacklisting" },
    { key: "deviceFingerprinting" as const, label: "Device Fingerprinting" },
  ];
  const matrix = [
    {
      category: "Business Entity (KYB Verified)",
      factors: ["Credit Score", "Years in Operation", "Complaint Ratio"],
      score: form.businessScore,
    },
    {
      category: "Attendee Purchase Velocity",
      factors: ["IP Reputation", "BIN Geo Match", "Rapid Retries"],
      score: form.purchaseScore,
    },
    {
      category: "Settlement Disbursement",
      factors: ["Bank Validation", "Holding Period", "Chargeback Rate"],
      score: form.settlementScore,
    },
  ];

  return (
    <div className="space-y-5 sm:space-y-6 max-w-7xl mx-auto relative">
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

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-sm sm:text-base lg:text-lg font-extrabold text-slate-900 tracking-tight uppercase">
            Risk &amp; Fraud Monitor
          </h1>
          <p className="text-[11px] sm:text-xs text-slate-500 font-medium">
            Real-time threat detection, transaction velocity checks, and anomaly monitoring.
          </p>
        </div>
        {form.emergencyLock && (
          <span className="px-3 py-1.5 bg-red-600 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 animate-pulse w-fit whitespace-nowrap shrink-0">
            <ShieldAlert className="w-4 h-4" /> EMERGENCY LOCK ACTIVE
          </span>
        )}
      </div>

      <div className="flex gap-5 sm:gap-8 border-b border-slate-200 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">
        {[
          { id: "monitor", label: "Live Monitor", icon: <Activity className="w-4 h-4" /> },
          { id: "scoring", label: "Risk Scoring Matrix", icon: <Target className="w-4 h-4" /> },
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

      {activeTab === "monitor" && (
        <div className="space-y-5 sm:space-y-6">
          <div>
            <div className="flex lg:grid lg:grid-cols-4 gap-2.5 sm:gap-4 overflow-x-auto no-scrollbar snap-x snap-mandatory -mx-4 px-4 sm:mx-0 sm:px-0 pb-1">
              {kpiStats.map((stat, i) => {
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
                    <div className="text-base sm:text-lg lg:text-xl font-extrabold text-slate-900 tracking-tight leading-none">
                      {stat.value}
                    </div>
                    <p className="text-[10px] sm:text-[11px] font-medium text-slate-400 mt-0.5 truncate">
                      {stat.sub}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 sm:gap-6">
            <div className="lg:col-span-2 bg-white rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-2xs overflow-hidden">
              <div className="p-4 sm:p-6 border-b border-slate-100 flex justify-between items-center gap-3">
                <h3 className="font-extrabold text-sm sm:text-base text-slate-900 uppercase tracking-tight">
                  Active Anomalies
                </h3>
                <Link
                  href="/dashboard/admin/audit"
                  className="text-orange-600 text-xs font-black uppercase tracking-wider hover:underline whitespace-nowrap shrink-0"
                >
                  View All Logs
                </Link>
              </div>
              <div className="divide-y divide-slate-100">
                {activeAnomalies.map((item) => (
                  <div
                    key={item.id}
                    className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/60 transition-colors"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center justify-between sm:justify-start gap-2 text-[11px] font-bold">
                        <span
                          className={`font-black uppercase tracking-wider whitespace-nowrap shrink-0 ${
                            item.priority === "Critical"
                              ? "text-red-600"
                              : item.priority === "High"
                                ? "text-orange-600"
                                : "text-amber-600"
                          }`}
                        >
                          {item.priority} Severity
                        </span>
                        <span className="text-slate-300">•</span>
                        <span className="text-slate-400 truncate">{item.time}</span>
                      </div>
                      <h4 className="font-extrabold text-sm text-slate-900">{item.title}</h4>
                      <p className="text-xs text-slate-500 font-medium line-clamp-2">{item.desc}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setInvestigateAnomaly(item)}
                      className="px-3.5 py-2 bg-slate-900 text-white rounded-xl text-xs font-bold hover:bg-orange-600 transition-all w-fit shrink-0 cursor-pointer shadow-xs"
                    >
                      Investigate
                    </button>
                  </div>
                ))}

                {activeAnomalies.length === 0 && (
                  <div className="p-8 text-center text-slate-400">
                    <CheckCircle2 className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    <p className="text-xs font-bold text-slate-900">No anomalies detected</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      New anomalies will appear here once detected.
                    </p>
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-5">
              <div className="bg-slate-900 rounded-2xl sm:rounded-3xl p-5 sm:p-6 text-white shadow-lg">
                <h3 className="text-sm sm:text-base font-extrabold mb-3 pb-2 border-b border-white/10">
                  Detection Rules
                </h3>
                <div className="divide-y divide-white/10 text-xs">
                  {rules.map((rule) => {
                    const enabled = form[rule.key];
                    return (
                      <div key={rule.key} className="flex items-center justify-between py-3">
                        <span className="font-bold text-slate-200">{rule.label}</span>
                        <button
                          type="button"
                          onClick={() =>
                            void saveConfig(
                              { [rule.key]: !enabled },
                              `${rule.label} ${enabled ? "deactivated" : "activated"}`,
                            )
                          }
                          className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer p-0.5 ${
                            enabled ? "bg-orange-600" : "bg-slate-700"
                          }`}
                          aria-label={`Toggle ${rule.label}`}
                        >
                          <span
                            className={`block w-5 h-5 bg-white rounded-full shadow-xs transition-transform transform ${
                              enabled ? "translate-x-5" : "translate-x-0"
                            }`}
                          />
                        </button>
                      </div>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => setShowThresholds(true)}
                  className="w-full mt-4 py-2.5 bg-white text-slate-900 rounded-xl font-bold text-xs hover:bg-orange-50 transition-all cursor-pointer"
                >
                  Adjust Thresholds
                </button>
              </div>

              <div className="bg-orange-50/90 rounded-2xl sm:rounded-3xl border border-orange-200/70 p-5">
                <div className="flex items-center gap-2 mb-2">
                  <Zap className="w-4 h-4 text-orange-600" />
                  <h4 className="font-extrabold text-sm text-orange-950">Incident Response</h4>
                </div>
                <p className="text-xs text-orange-800 leading-relaxed font-medium mb-4">
                  Emergency override freezes all outbound settlements immediately.
                </p>
                <button
                  type="button"
                  onClick={() => setShowEmergencyLock(true)}
                  className="w-full py-2.5 bg-red-600 text-white rounded-xl font-bold text-xs shadow-sm hover:bg-red-700 transition-all cursor-pointer"
                >
                  {form.emergencyLock ? "Lift System Lock" : "System Lock (Emergency)"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === "scoring" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 sm:gap-6">
          <div className="lg:col-span-2 bg-white p-4 sm:p-6 rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-2xs">
            <h3 className="font-extrabold text-sm sm:text-base text-slate-900 flex items-center gap-2 pb-3 border-b border-slate-100">
              <Target className="w-4 h-4 text-orange-600" /> Unified Risk Scoring Matrix
            </h3>

            <div className="divide-y divide-slate-100">
              {matrix.map((entry) => (
                <div key={entry.category} className="py-4 space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-extrabold text-sm text-slate-900">{entry.category}</span>
                    <span className="text-xs font-black text-slate-400 whitespace-nowrap shrink-0">
                      {entry.score === 0 ? "Not scored" : `${entry.score}/100`}
                    </span>
                  </div>
                  <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                    <div
                      className="bg-orange-600 h-full rounded-full"
                      style={{ width: `${Math.max(0, Math.min(100, entry.score))}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Weighted factors: {entry.factors.join(", ")}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <Modal
        isOpen={Boolean(investigateAnomaly)}
        onClose={() => setInvestigateAnomaly(null)}
        title={investigateAnomaly ? `${investigateAnomaly.priority} Severity Incident` : "Incident"}
      >
        {investigateAnomaly && (
          <div className="space-y-4">
            <div>
              <h4 className="text-sm font-extrabold text-slate-900">
                {investigateAnomaly.title}
              </h4>
              <p className="text-[11px] text-slate-500">
                {investigateAnomaly.type} • {investigateAnomaly.time}
              </p>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between gap-3">
                <span className="text-slate-400 font-bold">Affected Subject:</span>
                <span className="font-bold text-slate-800 truncate">{investigateAnomaly.user}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-slate-400 font-bold">Origin IP Address:</span>
                <span className="font-mono font-bold text-slate-800 truncate">{investigateAnomaly.ip}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-slate-400 font-bold">Detection Timestamp:</span>
                <span className="font-bold text-slate-800 truncate">{investigateAnomaly.time}</span>
              </div>
            </div>

            <p className="text-xs text-slate-600 font-medium leading-relaxed">
              {investigateAnomaly.desc}
            </p>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => handleDismissAnomaly(investigateAnomaly)}
                className="px-3.5 py-2 border border-slate-200 text-slate-600 hover:bg-slate-50 rounded-xl text-xs font-bold cursor-pointer"
              >
                Dismiss
              </button>
              <button
                type="button"
                onClick={() => handleFreezeUser(investigateAnomaly)}
                className="px-4 py-2 bg-red-600 text-white rounded-xl text-xs font-bold hover:bg-red-700 transition-colors cursor-pointer shadow-xs"
              >
                Freeze Account
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        isOpen={showThresholds}
        onClose={() => setShowThresholds(false)}
        title="Adjust Risk Thresholds"
      >
        <div className="space-y-4 text-xs">
          <div>
            <div className="flex justify-between font-bold text-slate-700 mb-1">
              <span>Max Ticket Checkout Attempts / Min</span>
              <span className="text-orange-600 whitespace-nowrap shrink-0">
                {form.velocityLimit} req/min
              </span>
            </div>
            <input
              type="range"
              min="5"
              max="50"
              value={form.velocityLimit}
              onChange={(e) => setForm({ ...form, velocityLimit: Number(e.target.value) })}
              className="w-full accent-orange-600 cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between font-bold text-slate-700 mb-1">
              <span>Max Consecutive Login Failures</span>
              <span className="text-orange-600 whitespace-nowrap shrink-0">
                {form.maxFailures} attempts
              </span>
            </div>
            <input
              type="range"
              min="3"
              max="10"
              value={form.maxFailures}
              onChange={(e) => setForm({ ...form, maxFailures: Number(e.target.value) })}
              className="w-full accent-orange-600 cursor-pointer"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-4 mt-4 border-t border-slate-100">
          <button
            type="button"
            onClick={() => setShowThresholds(false)}
            className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              void saveConfig(
                { velocityLimit: form.velocityLimit, maxFailures: form.maxFailures },
                "Threshold limits saved",
              );
              setShowThresholds(false);
            }}
            className="px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-bold hover:bg-orange-600 transition-colors cursor-pointer shadow-xs"
          >
            Save
          </button>
        </div>
      </Modal>

      <Modal
        isOpen={showEmergencyLock}
        onClose={() => setShowEmergencyLock(false)}
        title={form.emergencyLock ? "Lift Emergency Lock" : "Emergency System Freeze"}
        maxWidth="md"
      >
        <p className="text-xs text-slate-500 font-medium mt-1 leading-relaxed">
          {form.emergencyLock
            ? "Are you sure you want to lift the emergency freeze and resume outbound settlements?"
            : "This will immediately halt all outbound settlements, ticket disbursements, and gateway transfers across the platform."}
        </p>
        <div className="flex items-center justify-end gap-2 pt-4 mt-4 border-t border-slate-100">
          <button
            type="button"
            onClick={() => setShowEmergencyLock(false)}
            className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={toggleEmergencyLock}
            className="px-4 py-2 bg-red-600 text-white rounded-xl text-xs font-bold hover:bg-red-700 transition-colors cursor-pointer shadow-xs"
          >
            {form.emergencyLock ? "Lift Lock" : "Freeze System"}
          </button>
        </div>
      </Modal>
    </div>
  );
}
