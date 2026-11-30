"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  TrendingUp,
  PieChart,
  Lock,
  Unlock,
  AlertTriangle,
  Download,
  RefreshCw,
  Settings,
  CreditCard,
  Globe,
  Wallet,
  X
} from "lucide-react";
import { platformApi, type PlatformItem } from "@/lib/api";
import { useApiResource } from "@/lib/useApiResource";
import { usePlatformResource } from "@/lib/usePlatformResource";

interface Settlement {
  id: string;
  recordId: string;
  name: string;
  amount: string;
  date: string;
  status: string;
}

interface Processor {
  id: string;
  recordId: string;
  name: string;
  status: string;
  color: string;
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

function readNumber(source: Record<string, unknown>, keys: string[], fallback = 0): number {
  for (const key of keys) {
    const value = source[key];
    if (typeof value === "number") return value;
    if (typeof value === "string" && value.trim()) {
      const parsed = Number(value);
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  return fallback;
}

function formatCurrency(value: number): string {
  return `£${value.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatDate(value: unknown): string {
  if (typeof value !== "string") return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function mapSettlement(record: PlatformItem): Settlement {
  const source = record as Record<string, unknown>;
  return {
    id: readText(source, ["businessId", "reference"], record.id),
    recordId: record.id,
    name: readText(source, ["businessName", "name"], record.key ?? "Settlement"),
    amount: formatCurrency(readNumber(source, ["amount", "heldAmount", "value"])),
    date: formatDate(readText(source, ["releaseDate", "date"], record.createdAt)),
    status: readText(source, ["status"], record.status),
  };
}

function mapProcessor(record: PlatformItem): Processor {
  const source = record as Record<string, unknown>;
  const status = readText(source, ["status"], record.status);
  return {
    id: readText(source, ["code", "name"], record.key ?? record.id),
    recordId: record.id,
    name: readText(source, ["name", "title"], record.key ?? "Payment gateway"),
    status,
    color: status.toLowerCase().includes("active") ? "text-emerald-600" : "text-orange-600",
  };
}

export default function FinancialHubPage() {
  const statsResource = useApiResource<Record<string, number>>("/admin/revenue/stats");
  const disputesResource = useApiResource<PlatformItem[]>("/admin/disputes");
  const settlementsResource = usePlatformResource<PlatformItem>("settlement");
  const gatewaysResource = usePlatformResource<PlatformItem>("payment_gateway");
  const configResource = usePlatformResource<PlatformItem>("admin_config");

  const [activeTab, setActiveTab] = useState("overview");
  const [showBulkReleaseModal, setShowBulkReleaseModal] = useState(false);
  const [manageTarget, setManageTarget] = useState<Settlement | null>(null);
  const [configProcessor, setConfigProcessor] = useState<Processor | null>(null);
  const [showAddGatewayModal, setShowAddGatewayModal] = useState(false);
  const [newGatewayName, setNewGatewayName] = useState("");
  const [baseCurrency, setBaseCurrency] = useState("GBP (£)");
  const [settlementCycle, setSettlementCycle] = useState("T+7");
  const [autoSweep, setAutoSweep] = useState(true);
  const [holdOnDispute, setHoldOnDispute] = useState(true);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const stats = statsResource.data ?? {};
  const settlements = useMemo(
    () => (settlementsResource.data ?? []).map(mapSettlement),
    [settlementsResource.data],
  );
  const processors = useMemo(
    () => (gatewaysResource.data ?? []).map(mapProcessor),
    [gatewaysResource.data],
  );
  const disputes = disputesResource.data ?? [];
  const adminConfig = useMemo(
    () => (configResource.data ?? []).find((item) => item.key === "default") ?? null,
    [configResource.data],
  );

  useEffect(() => {
    if (!adminConfig) return;
    const source = adminConfig as Record<string, unknown>;
    setBaseCurrency(readText(source, ["baseCurrency"], "GBP (£)"));
    setSettlementCycle(readText(source, ["settlementCycle"], "T+7"));
    setAutoSweep(source.autoSweep !== false);
    setHoldOnDispute(source.holdOnDispute !== false);
  }, [adminConfig]);

  const escrowTotal = settlements
    .filter((item) => item.status.toLowerCase().includes("escrow") || item.status.toLowerCase().includes("processing"))
    .reduce((sum, item) => sum + Number(item.amount.replace(/[^\d.]/g, "")), 0);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  const saveConfig = async (patch: Record<string, unknown>) => {
    const payload = {
      ...(adminConfig ? recordData(adminConfig) : {}),
      baseCurrency,
      settlementCycle,
      autoSweep,
      holdOnDispute,
      ...patch,
    };
    try {
      if (adminConfig) {
        await configResource.update(adminConfig.id, payload);
      } else {
        await platformApi.create("admin_config", { key: "default", data: payload });
        await configResource.reload();
      }
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Configuration update failed");
    }
  };

  const handleDownloadReport = () => {
    const header = "Business ID,Business Name,Held Amount,Release Date,Status";
    const rows = settlements.map(
      (s) => `"${s.id}","${s.name}","${s.amount}","${s.date}","${s.status}"`,
    );
    const blob = new Blob([[header, ...rows].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "247GBS-Admin-Settlement-Report.csv";
    link.click();
    URL.revokeObjectURL(url);
    showToast("Settlement report CSV downloaded");
  };

  const updateSettlement = async (target: Settlement, status: string, message: string) => {
    try {
      const record = settlementsResource.data?.find((item) => item.id === target.recordId);
      if (!record) return;
      await settlementsResource.update(target.recordId, { ...recordData(record), status });
      showToast(message);
      setManageTarget(null);
      setShowBulkReleaseModal(false);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Settlement update failed");
    }
  };

  const handleAddGateway = async () => {
    const name = newGatewayName.trim();
    if (!name) return;
    try {
      await gatewaysResource.create({ name, status: "Standby Ready" });
      setNewGatewayName("");
      setShowAddGatewayModal(false);
      showToast(`${name} added to gateway pool`);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Gateway add failed");
    }
  };

  const error = statsResource.error ?? disputesResource.error ?? settlementsResource.error ?? gatewaysResource.error ?? configResource.error;

  return (
    <div className="space-y-5 sm:space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-sm sm:text-base lg:text-lg font-extrabold text-slate-900 tracking-tight uppercase">
            Revenue & Settlements
          </h1>
          <p className="text-[11px] sm:text-xs text-slate-500 font-medium">
            Platform revenue oversight, escrow releases, and payment gateway routing.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={handleDownloadReport}
            className="bg-white border border-slate-200/80 text-slate-700 px-3.5 py-2 rounded-xl text-xs font-bold hover:bg-slate-50 inline-flex items-center gap-1.5 shadow-2xs cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span>Settlement Report</span>
          </button>
          <button
            type="button"
            onClick={() => setShowBulkReleaseModal(true)}
            className="bg-orange-600 text-white px-4 py-2 rounded-xl text-xs font-bold hover:bg-orange-700 shadow-sm inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Unlock className="w-3.5 h-3.5" />
            <span>Bulk Release</span>
          </button>
        </div>
      </div>

      <div className="flex gap-5 sm:gap-8 border-b border-slate-200 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">
        {[
          { id: "overview", label: "Overview & Escrow", icon: <PieChart className="w-4 h-4" /> },
          { id: "gateways", label: "Gateways & Currency", icon: <CreditCard className="w-4 h-4" /> },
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
              <div className="flex md:grid md:grid-cols-3 gap-2.5 sm:gap-4 overflow-x-auto no-scrollbar snap-x snap-mandatory -mx-4 px-4 sm:mx-0 sm:px-0 pb-1">
                <div className="w-[52%] min-w-[172px] sm:w-[200px] md:w-auto shrink-0 snap-start bg-slate-900 rounded-2xl p-3.5 sm:p-5 text-white relative overflow-hidden shadow-md flex flex-col justify-between">
                  <div className="relative z-10">
                    <div className="flex items-center justify-between gap-1.5 mb-1">
                      <p className="text-[10px] sm:text-xs font-bold uppercase text-slate-400 tracking-wider whitespace-nowrap">
                        Total Volume
                      </p>
                      <ArrowUpRight className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    </div>
                    <h3 className="text-base sm:text-xl font-black leading-none truncate">
                      {formatCurrency(Number(stats.totalRevenue ?? 0))}
                    </h3>
                  </div>
                  <p className="mt-1.5 text-slate-400 text-[10px] sm:text-xs font-semibold whitespace-nowrap">
                    {Number(stats.totalTransactions ?? 0)} transactions
                  </p>
                </div>

                <div className="w-[52%] min-w-[172px] sm:w-[200px] md:w-auto shrink-0 snap-start bg-white rounded-2xl p-3.5 sm:p-5 border border-slate-200/80 shadow-2xs flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-1.5 mb-1">
                      <p className="text-[10px] sm:text-xs font-bold uppercase text-slate-400 tracking-wider truncate">
                        Commission Revenue
                      </p>
                      <TrendingUp className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    </div>
                    <h3 className="text-base sm:text-xl font-black text-slate-900 leading-none truncate">
                      {formatCurrency(Number(stats.commissionRevenue ?? 0))}
                    </h3>
                  </div>
                  <p className="mt-1.5 text-slate-400 text-[10px] sm:text-xs font-semibold whitespace-nowrap">
                    {formatCurrency(Number(stats.walletTurnover ?? 0))} wallet turnover
                  </p>
                </div>

                <div className="w-[52%] min-w-[172px] sm:w-[200px] md:w-auto shrink-0 snap-start bg-white rounded-2xl p-3.5 sm:p-5 border border-slate-200/80 shadow-2xs flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-1.5 mb-1">
                      <p className="text-[10px] sm:text-xs font-bold uppercase text-slate-400 tracking-wider truncate">
                        Funds in Escrow
                      </p>
                      <Lock className="w-3.5 h-3.5 text-orange-600 shrink-0" />
                    </div>
                    <h3 className="text-base sm:text-xl font-black text-orange-600 leading-none truncate">
                      {formatCurrency(escrowTotal)}
                    </h3>
                  </div>
                  <p className="mt-1.5 text-slate-400 text-[10px] sm:text-xs font-semibold whitespace-nowrap">
                    {settlements.length} settlement records
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-center gap-1.5 mt-2 md:hidden">
                <span className="w-4 h-1 rounded-full bg-orange-600" />
                <span className="w-1.5 h-1 rounded-full bg-slate-300" />
                <span className="w-1.5 h-1 rounded-full bg-slate-300" />
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 sm:gap-6">
              <div className="lg:col-span-2 bg-white rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-2xs overflow-hidden flex flex-col">
                <div className="p-4 sm:p-6 border-b border-slate-100 flex justify-between items-center">
                  <h3 className="font-extrabold text-sm sm:text-base text-slate-900 uppercase tracking-tight">
                    Escrow & Settlements
                  </h3>
                  <button
                    type="button"
                    onClick={handleDownloadReport}
                    className="text-orange-600 text-xs font-black uppercase tracking-wider hover:underline cursor-pointer"
                  >
                    Export All
                  </button>
                </div>

                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50/80 border-b border-slate-100">
                        <th className="px-6 py-3.5 text-[10px] font-black uppercase text-slate-400 tracking-widest">Business</th>
                        <th className="px-6 py-3.5 text-[10px] font-black uppercase text-slate-400 tracking-widest">Held Amount</th>
                        <th className="px-6 py-3.5 text-[10px] font-black uppercase text-slate-400 tracking-widest">Release Date</th>
                        <th className="px-6 py-3.5 text-[10px] font-black uppercase text-slate-400 tracking-widest">Status</th>
                        <th className="px-6 py-3.5 text-[10px] font-black uppercase text-slate-400 tracking-widest text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {settlements.map((s) => (
                        <tr key={s.recordId} className="hover:bg-slate-50/60 transition-colors">
                          <td className="px-6 py-4">
                            <p className="text-xs sm:text-sm font-bold text-slate-900">{s.name}</p>
                            <p className="text-[10px] text-slate-400 font-bold uppercase">ID: {s.id}</p>
                          </td>
                          <td className="px-6 py-4">
                            <span className="text-xs sm:text-sm font-black text-slate-900">{s.amount}</span>
                          </td>
                          <td className="px-6 py-4 text-xs font-bold text-slate-600">{s.date}</td>
                          <td className="px-6 py-4">
                            <span className="text-[11px] font-black uppercase tracking-wider text-blue-600 whitespace-nowrap shrink-0">
                              {s.status}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-right">
                            <button
                              type="button"
                              onClick={() => setManageTarget(s)}
                              className="text-xs font-black text-orange-600 uppercase tracking-wider hover:underline cursor-pointer"
                            >
                              Manage
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="md:hidden divide-y divide-slate-100">
                  {settlements.map((s) => (
                    <div key={s.recordId} className="p-4 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-extrabold text-sm text-slate-900">{s.name}</p>
                          <p className="text-[10px] font-bold text-slate-400 uppercase">
                            ID: {s.id} • {s.date}
                          </p>
                        </div>
                        <span className="text-sm font-black text-slate-900">{s.amount}</span>
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                        <span className="font-black uppercase text-[10px] tracking-wider text-blue-600 whitespace-nowrap shrink-0">
                          {s.status}
                        </span>
                        <button
                          type="button"
                          onClick={() => setManageTarget(s)}
                          className="font-black text-orange-600 uppercase text-[11px] cursor-pointer"
                        >
                          Manage &rarr;
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                {settlements.length === 0 && (
                  <div className="py-10 px-4 text-center">
                    <Wallet className="w-7 h-7 text-slate-300 mx-auto mb-2" />
                    <p className="text-sm font-bold text-slate-900">No settlements found</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {settlementsResource.loading
                        ? "Loading settlement records..."
                        : "Escrow holds and payout batches will appear here."}
                    </p>
                  </div>
                )}
              </div>

              <div className="space-y-5">
                <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-2xs p-4 sm:p-6 space-y-4">
                  <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
                    <h3 className="font-extrabold text-sm sm:text-base text-slate-900 uppercase tracking-tight">
                      Chargeback Monitor
                    </h3>
                    <AlertTriangle className="w-4 h-4 text-orange-600" />
                  </div>
                  <div className="flex items-baseline justify-between">
                    <div>
                      <p className="text-2xl font-black text-slate-900">{disputes.length}</p>
                      <p className="text-[10px] text-slate-400 font-bold uppercase">
                        Open disputes
                      </p>
                    </div>
                    <span className="text-slate-400 text-[11px] font-black uppercase tracking-wider whitespace-nowrap shrink-0">
                      {formatCurrency(escrowTotal)}
                    </span>
                  </div>
                  <div className="pt-3 border-t border-slate-100 space-y-2 text-xs">
                    <div className="flex justify-between font-bold">
                      <span className="text-slate-500">Active Disputes</span>
                      <span className="text-slate-900">{disputes.length}</span>
                    </div>
                    <div className="flex justify-between font-bold">
                      <span className="text-slate-500">Potential Recovery</span>
                      <span className="text-slate-900">{formatCurrency(escrowTotal)}</span>
                    </div>
                  </div>
                </div>

                <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-2xs p-4 sm:p-6">
                  <div className="flex items-center gap-2 mb-2">
                    <RefreshCw className="w-4 h-4 text-orange-600" />
                    <h4 className="font-extrabold text-sm text-slate-900">Gateway Failover</h4>
                  </div>
                  <p className="text-xs text-slate-500 leading-relaxed font-medium mb-4">
                    Configure payment gateway routing and automatic failover priorities.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab("gateways")}
                    className="w-full py-2.5 bg-white text-orange-600 border border-orange-200 rounded-xl font-bold text-xs shadow-2xs hover:bg-orange-600 hover:text-white transition-all cursor-pointer"
                  >
                    Configure Routing
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === "gateways" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-6">
            <div className="bg-white p-4 sm:p-6 rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-2xs">
              <div className="pb-3 border-b border-slate-100 mb-3">
                <h3 className="font-extrabold text-sm sm:text-base text-slate-900 flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-orange-600" /> Payment Processors
                </h3>
                <p className="text-slate-500 text-xs mt-0.5">
                  Manage active gateways and automatic failover rules.
                </p>
              </div>

              <div className="divide-y divide-slate-100">
                {processors.map((proc) => (
                  <div key={proc.recordId} className="flex items-center justify-between py-3.5">
                    <div>
                      <h4 className="font-extrabold text-xs sm:text-sm text-slate-900">{proc.name}</h4>
                      <p className={`text-[10px] ${proc.color} font-black uppercase tracking-wider whitespace-nowrap shrink-0`}>
                        {proc.status}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setConfigProcessor(proc)}
                      className="text-slate-400 hover:text-slate-900 p-1.5 cursor-pointer"
                      aria-label={`Configure ${proc.name}`}
                    >
                      <Settings className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setShowAddGatewayModal(true)}
                className="w-full mt-3 py-2.5 border border-dashed border-slate-300 rounded-xl text-slate-500 text-xs font-bold hover:border-orange-300 hover:text-orange-600 transition-all cursor-pointer"
              >
                + Add Payment Gateway
              </button>
            </div>

            <div className="space-y-5">
              <div className="bg-white p-4 sm:p-6 rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-2xs space-y-4">
                <h3 className="font-extrabold text-sm sm:text-base text-slate-900 flex items-center gap-2 pb-2.5 border-b border-slate-100">
                  <Globe className="w-4 h-4 text-orange-600" /> Currency & Settlement Cycle
                </h3>

                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-400 mb-1.5">
                    Base Currency
                  </label>
                  <select
                    value={baseCurrency}
                    onChange={(e) => {
                      setBaseCurrency(e.target.value);
                      void saveConfig({ baseCurrency: e.target.value });
                    }}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-bold text-slate-900 outline-none"
                  >
                    <option value="GBP (£)">GBP (£)</option>
                    <option value="USD ($)">USD ($)</option>
                    <option value="EUR (€)">EUR (€)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-400 mb-1.5">
                    Settlement Cycle
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {["T+2", "T+7", "T+30"].map((cycle) => (
                      <button
                        key={cycle}
                        type="button"
                        onClick={() => {
                          setSettlementCycle(cycle);
                          void saveConfig({ settlementCycle: cycle });
                        }}
                        className={`py-2 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                          cycle === settlementCycle
                            ? "bg-orange-600 text-white border-orange-600"
                            : "bg-slate-50 border-slate-200 text-slate-600 hover:border-orange-300"
                        }`}
                      >
                        {cycle}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="bg-slate-900 p-5 sm:p-6 rounded-2xl sm:rounded-3xl text-white shadow-lg">
                <h3 className="font-extrabold text-sm sm:text-base flex items-center gap-2 pb-3 border-b border-white/10">
                  <Wallet className="w-4 h-4 text-orange-400" /> Treasury Controls
                </h3>
                <div className="divide-y divide-white/10 text-xs">
                  <div className="flex items-center justify-between py-3">
                    <span className="font-bold">Auto-Sweep to Bank</span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={autoSweep}
                      onClick={() => {
                        setAutoSweep(!autoSweep);
                        void saveConfig({ autoSweep: !autoSweep });
                      }}
                      className={`w-10 h-5 rounded-full relative transition-colors cursor-pointer ${
                        autoSweep ? "bg-emerald-500" : "bg-slate-600"
                      }`}
                    >
                      <div
                        className={`absolute top-1 w-3 h-3 bg-white rounded-full transition-all ${
                          autoSweep ? "right-1" : "left-1"
                        }`}
                      />
                    </button>
                  </div>
                  <div className="flex items-center justify-between pt-3">
                    <span className="font-bold">Hold Funds on Dispute</span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={holdOnDispute}
                      onClick={() => {
                        setHoldOnDispute(!holdOnDispute);
                        void saveConfig({ holdOnDispute: !holdOnDispute });
                      }}
                      className={`w-10 h-5 rounded-full relative transition-colors cursor-pointer ${
                        holdOnDispute ? "bg-emerald-500" : "bg-slate-600"
                      }`}
                    >
                      <div
                        className={`absolute top-1 w-3 h-3 bg-white rounded-full transition-all ${
                          holdOnDispute ? "right-1" : "left-1"
                        }`}
                      />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {toastMsg && (
        <div className="fixed top-6 right-4 sm:right-8 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-xl shadow-lg text-xs font-bold">
          {toastMsg}
        </div>
      )}

      {showBulkReleaseModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-sm border border-slate-200 shadow-2xl p-5 space-y-4">
            <h3 className="text-sm font-extrabold text-slate-900">Confirm Bulk Escrow Release</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Release all eligible settlements currently in escrow to exhibitor accounts? Disputed holds will remain protected.
            </p>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowBulkReleaseModal(false)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const queue = settlements.filter((s) => s.status.toLowerCase().includes("escrow"));
                  if (queue.length === 0) {
                    setShowBulkReleaseModal(false);
                    showToast("No escrow settlements eligible for release");
                    return;
                  }
                  void Promise.all(
                    queue.map((s) => updateSettlement(s, "Processing", `${queue.length} settlements queued for payout`)),
                  );
                }}
                className="px-4 py-2 rounded-xl bg-orange-600 text-white text-xs font-bold hover:bg-orange-700 cursor-pointer"
              >
                Release Funds
              </button>
            </div>
          </div>
        </div>
      )}

      {manageTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-sm border border-slate-200 shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900">Manage Settlement</h3>
              <button
                type="button"
                onClick={() => setManageTarget(null)}
                className="w-7 h-7 rounded-lg text-slate-400 hover:bg-slate-100 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="text-xs text-slate-600 space-y-1">
              <p><strong className="text-slate-900">{manageTarget.name}</strong> ({manageTarget.id})</p>
              <p>Amount: <strong className="text-slate-900">{manageTarget.amount}</strong> • Status: <strong className="text-orange-600">{manageTarget.status}</strong></p>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => void updateSettlement(manageTarget, "Disputed Hold", `${manageTarget.name} placed on hold`)}
                className="px-3.5 py-2 rounded-xl border border-red-200 text-red-600 text-xs font-bold hover:bg-red-50 cursor-pointer"
              >
                Place Hold
              </button>
              <button
                type="button"
                onClick={() => void updateSettlement(manageTarget, "Processing", `${manageTarget.amount} released for ${manageTarget.name}`)}
                className="px-4 py-2 rounded-xl bg-orange-600 text-white text-xs font-bold hover:bg-orange-700 cursor-pointer"
              >
                Release Now
              </button>
            </div>
          </div>
        </div>
      )}

      {configProcessor && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-sm border border-slate-200 shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900">Configure {configProcessor.name}</h3>
              <button
                type="button"
                onClick={() => setConfigProcessor(null)}
                className="w-7 h-7 rounded-lg text-slate-400 hover:bg-slate-100 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              Routing priority and webhook signature verification for{" "}
              <strong className="text-slate-900">{configProcessor.name}</strong> are stored in the gateway registry.
            </p>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setConfigProcessor(null)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={async () => {
                  const record = gatewaysResource.data?.find((item) => item.id === configProcessor.recordId);
                  if (!record) return;
                  try {
                    await gatewaysResource.update(record.id, { ...recordData(record), status: "Primary Active" });
                    showToast(`${configProcessor.name} configuration saved`);
                    setConfigProcessor(null);
                  } catch (error) {
                    showToast(error instanceof Error ? error.message : "Gateway update failed");
                  }
                }}
                className="px-4 py-2 rounded-xl bg-orange-600 text-white text-xs font-bold hover:bg-orange-700 cursor-pointer"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {showAddGatewayModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-sm border border-slate-200 shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900">Add Payment Gateway</h3>
              <button
                type="button"
                onClick={() => setShowAddGatewayModal(false)}
                className="w-7 h-7 rounded-lg text-slate-400 hover:bg-slate-100 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              value={newGatewayName}
              onChange={(e) => setNewGatewayName(e.target.value)}
              placeholder="e.g. Adyen, Worldpay, GoCardless"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs outline-none focus:border-orange-500"
            />
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowAddGatewayModal(false)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleAddGateway()}
                className="px-4 py-2 rounded-xl bg-orange-600 text-white text-xs font-bold hover:bg-orange-700 cursor-pointer"
              >
                Add Gateway
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
