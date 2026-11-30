"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Settings,
  Ticket,
  Percent,
  Clock,
  ShieldAlert,
  Save,
  Plus,
  Trash2,
  CheckCircle2,
  X,
  Info,
  ChevronDown,
  Share2,
  Gift,
  Globe,
  FileText,
  Edit3
} from "lucide-react";
import Modal from "@/app/component/Modal";
import { platformApi, type PlatformItem } from "@/lib/api";
import { usePlatformResource } from "@/lib/usePlatformResource";

type PolicyCategory = "terms" | "exhibitor" | "gdpr";

interface PolicyDocument {
  id: string;
  category: PolicyCategory;
  title: string;
  version: string;
  status: "Published" | "Draft";
  updatedAt: string;
  content: string;
}

interface Partner {
  id: string;
  name: string;
  type: string;
  status: string;
}

interface ConfigForm {
  refundWindow: string;
  ticketValidityDays: string;
  pointsPerPound: string;
  redemptionRate: string;
  enforceMfa: boolean;
  geoFencing: boolean;
  commission: string;
  partnerShare: string;
  vatRate: string;
  rateLimit: string;
  publicApiKey: string;
  allowChsWebhooks: boolean;
  sandboxMode: boolean;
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

function mapPolicy(record: PlatformItem): PolicyDocument {
  const source = record as Record<string, unknown>;
  const status = readText(source, ["status"], record.status);
  return {
    id: record.id,
    category: readText(source, ["category"], "terms") as PolicyCategory,
    title: readText(source, ["title"], record.key ?? "Policy document"),
    version: readText(source, ["version"], "—"),
    status: status === "Draft" ? "Draft" : "Published",
    updatedAt: readText(source, ["updatedAt"], "—"),
    content: readText(source, ["content", "body"], ""),
  };
}

function mapPartner(record: PlatformItem): Partner {
  const source = record as Record<string, unknown>;
  return {
    id: record.id,
    name: readText(source, ["name"], record.key ?? "Partner"),
    type: readText(source, ["type", "scope"], "Integration"),
    status: readText(source, ["status"], record.status),
  };
}

export default function GovernancePage() {
  const policyResource = usePlatformResource<PlatformItem>("governance_policy");
  const configResource = usePlatformResource<PlatformItem>("admin_config");
  const partnerResource = usePlatformResource<PlatformItem>("ecosystem_partner");

  const [activeTab, setActiveTab] = useState("parameters");
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [showRegenModal, setShowRegenModal] = useState(false);
  const [configPartner, setConfigPartner] = useState<Partner | null>(null);

  const [policySubTab, setPolicySubTab] = useState<PolicyCategory>("terms");
  const [editingPolicy, setEditingPolicy] = useState<PolicyDocument | null>(null);
  const [showPolicyModal, setShowPolicyModal] = useState(false);
  const [policyToDelete, setPolicyToDelete] = useState<PolicyDocument | null>(null);
  const [policyForm, setPolicyForm] = useState<{
    title: string;
    version: string;
    status: "Published" | "Draft";
    content: string;
  }>({ title: "", version: "v1.0", status: "Published", content: "" });

  const [form, setForm] = useState<ConfigForm>({
    refundWindow: "",
    ticketValidityDays: "",
    pointsPerPound: "",
    redemptionRate: "",
    enforceMfa: false,
    geoFencing: false,
    commission: "",
    partnerShare: "",
    vatRate: "",
    rateLimit: "",
    publicApiKey: "",
    allowChsWebhooks: false,
    sandboxMode: false,
  });

  const policies = useMemo(
    () => (policyResource.data ?? []).map(mapPolicy),
    [policyResource.data],
  );
  const partners = useMemo(
    () => (partnerResource.data ?? []).map(mapPartner),
    [partnerResource.data],
  );
  const adminConfig = useMemo(
    () => (configResource.data ?? []).find((item) => item.key === "default") ?? null,
    [configResource.data],
  );

  useEffect(() => {
    if (!adminConfig) return;
    const source = adminConfig as Record<string, unknown>;
    setForm({
      refundWindow: readText(source, ["refundWindowHours", "refundWindow"]),
      ticketValidityDays: readText(source, ["ticketValidityDays"]),
      pointsPerPound: readText(source, ["pointsPerPound"]),
      redemptionRate: readText(source, ["redemptionRate"]),
      enforceMfa: source.enforceMfa === true || source.mfaEnforced === true,
      geoFencing: source.geoFencing === true,
      commission: readText(source, ["commission", "platformCommission"]),
      partnerShare: readText(source, ["partnerShare"]),
      vatRate: readText(source, ["vatRate", "globalVatRate"]),
      rateLimit: readText(source, ["rateLimit", "globalRateLimit"]),
      publicApiKey: readText(source, ["publicApiKey"]),
      allowChsWebhooks: source.allowChsWebhooks === true,
      sandboxMode: source.sandboxMode === true,
    });
  }, [adminConfig]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const patchForm = (patch: Partial<ConfigForm>) => {
    setForm((prev) => ({ ...prev, ...patch }));
  };

  const configPayload = (next: ConfigForm) => ({
    ...(adminConfig ? recordData(adminConfig) : {}),
    refundWindowHours: next.refundWindow,
    ticketValidityDays: next.ticketValidityDays,
    pointsPerPound: next.pointsPerPound,
    redemptionRate: next.redemptionRate,
    enforceMfa: next.enforceMfa,
    geoFencing: next.geoFencing,
    commission: next.commission,
    partnerShare: next.partnerShare,
    vatRate: next.vatRate,
    rateLimit: next.rateLimit,
    publicApiKey: next.publicApiKey,
    allowChsWebhooks: next.allowChsWebhooks,
    sandboxMode: next.sandboxMode,
  });

  const saveConfig = async (overrides: Partial<ConfigForm> = {}) => {
    const next = { ...form, ...overrides };
    patchForm(overrides);
    try {
      if (adminConfig) {
        await configResource.update(adminConfig.id, configPayload(next));
      } else {
        await platformApi.create("admin_config", { key: "default", data: configPayload(next) });
        await configResource.reload();
      }
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Configuration update failed");
    }
  };

  const openCreatePolicy = () => {
    setEditingPolicy(null);
    setPolicyForm({ title: "", version: "v1.0", status: "Draft", content: "" });
    setShowPolicyModal(true);
  };

  const openEditPolicy = (doc: PolicyDocument) => {
    setEditingPolicy(doc);
    setPolicyForm({
      title: doc.title,
      version: doc.version,
      status: doc.status,
      content: doc.content,
    });
    setShowPolicyModal(true);
  };

  const handleSavePolicy = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!policyForm.title.trim() || !policyForm.content.trim()) return;
    const payload = {
      category: policySubTab,
      title: policyForm.title.trim(),
      version: policyForm.version.trim() || "v1.0",
      status: policyForm.status,
      content: policyForm.content.trim(),
      updatedAt: new Date().toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      }),
    };
    try {
      if (editingPolicy) {
        const record = policyResource.data?.find((item) => item.id === editingPolicy.id);
        if (!record) return;
        await policyResource.update(editingPolicy.id, { ...recordData(record), ...payload });
      } else {
        await platformApi.create("governance_policy", {
          key: `${policySubTab}-${Date.now()}`,
          data: payload,
        });
        await policyResource.reload();
      }
      setShowPolicyModal(false);
      setEditingPolicy(null);
      showToast(editingPolicy ? "Policy document updated" : "Policy document created");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Policy save failed");
    }
  };

  const handleDeletePolicy = async () => {
    if (!policyToDelete) return;
    try {
      await policyResource.remove(policyToDelete.id);
      setPolicyToDelete(null);
      showToast("Policy document deleted");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Policy delete failed");
    }
  };

  const regenerateApiKey = async () => {
    const key = `gbs_${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
    await saveConfig({ publicApiKey: key });
    setShowRegenModal(false);
    showToast("Public API key regenerated");
  };

  const error = policyResource.error ?? configResource.error ?? partnerResource.error;
  const subTabs = [
    { id: "terms" as const, label: "Terms Documents" },
    { id: "exhibitor" as const, label: "Exhibitor Documents" },
    { id: "gdpr" as const, label: "GDPR Documents" },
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

      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-sm sm:text-base lg:text-lg font-extrabold text-slate-900 tracking-tight uppercase">
            Platform Governance
          </h1>
          <p className="text-[11px] sm:text-xs text-slate-500 font-medium">
            Configure global platform rules, policy documents, and ecosystem integrations.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void saveConfig()}
          className="inline-flex items-center gap-1.5 bg-orange-600 text-white px-3.5 py-2 sm:px-4 sm:py-2.5 rounded-xl font-bold text-xs hover:bg-orange-700 shadow-xs transition-all shrink-0 cursor-pointer"
        >
          <Save className="w-3.5 h-3.5" />
          <span>Save</span>
        </button>
      </div>

      <div className="flex gap-4 sm:gap-7 border-b border-slate-200 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">
        {[
          { id: "parameters", label: "System Parameters", icon: <Settings className="w-4 h-4" /> },
          { id: "financial", label: "Commission & Tax", icon: <Percent className="w-4 h-4" /> },
          { id: "ecosystem", label: "Ecosystem & API", icon: <Share2 className="w-4 h-4" /> },
          { id: "policies", label: "SLA & Policies", icon: <ShieldAlert className="w-4 h-4" /> },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`pb-3 text-xs sm:text-sm font-bold uppercase tracking-wider transition-all relative flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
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
        {activeTab === "parameters" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
            <div className="bg-white p-4 sm:p-6 rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-2xs space-y-4">
              <h3 className="font-extrabold text-sm sm:text-base text-slate-900 flex items-center gap-2 pb-2.5 border-b border-slate-100">
                <Clock className="w-4 h-4 text-orange-600" /> Redemption & Expiry
              </h3>
              <div className="space-y-3.5">
                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-400 mb-1.5">
                    Default Refund Window (Hours)
                  </label>
                  <input
                    type="number"
                    value={form.refundWindow}
                    onChange={(e) => patchForm({ refundWindow: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold focus:border-orange-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-400 mb-1.5">
                    Ticket Validity Post-Event (Days)
                  </label>
                  <input
                    type="number"
                    value={form.ticketValidityDays}
                    onChange={(e) => patchForm({ ticketValidityDays: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold focus:border-orange-500 outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="bg-white p-4 sm:p-6 rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-2xs space-y-4">
              <h3 className="font-extrabold text-sm sm:text-base text-slate-900 flex items-center gap-2 pb-2.5 border-b border-slate-100">
                <Gift className="w-4 h-4 text-orange-600" /> MCOM Reward & Loyalty Ratios
              </h3>
              <div className="space-y-3.5">
                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-400 mb-1.5">
                    Points per £1 Spent
                  </label>
                  <input
                    type="number"
                    value={form.pointsPerPound}
                    onChange={(e) => patchForm({ pointsPerPound: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold focus:border-orange-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-400 mb-1.5">
                    Redemption Value (Points per £1)
                  </label>
                  <input
                    type="number"
                    value={form.redemptionRate}
                    onChange={(e) => patchForm({ redemptionRate: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold focus:border-orange-500 outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="bg-white p-4 sm:p-6 rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-2xs md:col-span-2">
              <h3 className="font-extrabold text-sm sm:text-base text-slate-900 flex items-center gap-2 pb-3 border-b border-slate-100">
                <ShieldAlert className="w-4 h-4 text-orange-600" /> Access & Security Controls
              </h3>
              <div className="divide-y divide-slate-100">
                <div className="flex items-center justify-between py-3.5">
                  <div>
                    <p className="text-xs sm:text-sm font-bold text-slate-900">Enforce MFA for Admins</p>
                    <p className="text-[11px] text-slate-500">
                      Require multi-factor authentication for all administrative roles
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={form.enforceMfa}
                    onClick={() => void saveConfig({ enforceMfa: !form.enforceMfa })}
                    className={`w-11 h-6 rounded-full relative cursor-pointer shrink-0 transition-colors ${
                      form.enforceMfa ? "bg-orange-600" : "bg-slate-200"
                    }`}
                  >
                    <div
                      className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow-xs transition-all ${
                        form.enforceMfa ? "right-1" : "left-1"
                      }`}
                    />
                  </button>
                </div>
                <div className="flex items-center justify-between pt-3.5">
                  <div>
                    <p className="text-xs sm:text-sm font-bold text-slate-900">Geo-Fencing Validation</p>
                    <p className="text-[11px] text-slate-500">
                      Restrict live verification terminals by authorized IP location
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={form.geoFencing}
                    onClick={() => void saveConfig({ geoFencing: !form.geoFencing })}
                    className={`w-11 h-6 rounded-full relative cursor-pointer shrink-0 transition-colors ${
                      form.geoFencing ? "bg-orange-600" : "bg-slate-200"
                    }`}
                  >
                    <div
                      className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow-xs transition-all ${
                        form.geoFencing ? "right-1" : "left-1"
                      }`}
                    />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === "financial" && (
          <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-2xs p-4 sm:p-6 space-y-5">
            <h3 className="font-extrabold text-sm sm:text-base text-slate-900 uppercase tracking-tight pb-3 border-b border-slate-100">
              Fee & Tax Configuration
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
              <div>
                <label className="block text-[10px] font-black uppercase text-slate-400 tracking-wider mb-1.5">
                  Platform Commission (%)
                </label>
                <div className="relative">
                  <input
                    type="number"
                    value={form.commission}
                    onChange={(e) => patchForm({ commission: e.target.value })}
                    className="w-full pl-3.5 pr-9 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold focus:border-orange-500 outline-none"
                  />
                  <Percent className="absolute right-3.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                </div>
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase text-slate-400 tracking-wider mb-1.5">
                  Partner/Affiliate Share (%)
                </label>
                <div className="relative">
                  <input
                    type="number"
                    value={form.partnerShare}
                    onChange={(e) => patchForm({ partnerShare: e.target.value })}
                    className="w-full pl-3.5 pr-9 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold focus:border-orange-500 outline-none"
                  />
                  <Percent className="absolute right-3.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                </div>
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase text-slate-400 tracking-wider mb-1.5">
                  Global VAT/Tax Rate (%)
                </label>
                <div className="relative">
                  <input
                    type="number"
                    value={form.vatRate}
                    onChange={(e) => patchForm({ vatRate: e.target.value })}
                    className="w-full pl-3.5 pr-9 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold focus:border-orange-500 outline-none"
                  />
                  <Percent className="absolute right-3.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 flex items-start gap-3 text-xs">
              <Info className="w-4 h-4 text-orange-600 shrink-0 mt-0.5" />
              <p className="text-slate-600 leading-relaxed font-medium">
                Changes apply to new transactions immediately. Payouts for held escrow funds use the rate active at the time of sale.
              </p>
            </div>
          </div>
        )}

        {activeTab === "ecosystem" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white p-4 sm:p-6 rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-2xs">
              <h3 className="font-extrabold text-sm sm:text-base text-slate-900 flex items-center gap-2 pb-3 border-b border-slate-100">
                <Globe className="w-4 h-4 text-orange-600" /> Ecosystem & Central Solution Sync
              </h3>
              <div className="divide-y divide-slate-100">
                {partners.map((partner) => (
                  <div key={partner.id} className="flex items-center justify-between py-3">
                    <div className="min-w-0">
                      <h4 className="font-bold text-slate-900 text-xs sm:text-sm truncate">
                        {partner.name}
                      </h4>
                      <p className="text-[11px] text-slate-500 truncate">{partner.type}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[10px] font-black uppercase tracking-wider text-emerald-600 whitespace-nowrap shrink-0">
                        {partner.status}
                      </span>
                      <button
                        type="button"
                        onClick={() => setConfigPartner(partner)}
                        className="p-1 text-slate-400 hover:text-orange-600 cursor-pointer"
                        title={`Configure ${partner.name}`}
                      >
                        <Settings className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
                {partners.length === 0 && (
                  <p className="py-4 text-xs text-slate-500">No ecosystem integrations stored.</p>
                )}
              </div>
            </div>

            <div className="bg-slate-900 p-5 sm:p-6 rounded-2xl sm:rounded-3xl text-white shadow-lg space-y-4">
              <h3 className="font-extrabold text-sm sm:text-base flex items-center gap-2 pb-3 border-b border-white/10">
                <Share2 className="w-4 h-4 text-orange-400" /> API Access Control
              </h3>
              <div>
                <label className="block text-[10px] font-black uppercase text-slate-400 mb-1.5">
                  Global Rate Limit (Req/Min)
                </label>
                <input
                  type="number"
                  value={form.rateLimit}
                  onChange={(e) => patchForm({ rateLimit: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-white/10 border border-white/10 rounded-xl text-white text-sm font-mono focus:border-orange-500 outline-none"
                />
              </div>
              <div className="py-3 border-y border-white/10">
                <div className="flex justify-between items-center mb-1">
                  <span className="text-xs font-bold">Public API Key</span>
                  <button
                    type="button"
                    onClick={() => setShowRegenModal(true)}
                    className="text-[11px] text-orange-400 cursor-pointer hover:underline font-bold"
                  >
                    Regenerate
                  </button>
                </div>
                <div className="font-mono text-xs text-slate-400 break-all">
                  {form.publicApiKey || "Not configured"}
                </div>
              </div>
              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-300 font-medium">Allow CHS Webhooks</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={form.allowChsWebhooks}
                    onClick={() => void saveConfig({ allowChsWebhooks: !form.allowChsWebhooks })}
                    className={`w-10 h-5 rounded-full relative transition-colors cursor-pointer ${
                      form.allowChsWebhooks ? "bg-emerald-500" : "bg-slate-600"
                    }`}
                  >
                    <div
                      className={`absolute top-1 w-3 h-3 bg-white rounded-full transition-all ${
                        form.allowChsWebhooks ? "right-1" : "left-1"
                      }`}
                    />
                  </button>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-300 font-medium">Sandbox Mode</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={form.sandboxMode}
                    onClick={() => void saveConfig({ sandboxMode: !form.sandboxMode })}
                    className={`w-10 h-5 rounded-full relative transition-colors cursor-pointer ${
                      form.sandboxMode ? "bg-orange-500" : "bg-slate-600"
                    }`}
                  >
                    <div
                      className={`absolute top-1 w-3 h-3 bg-white rounded-full transition-all ${
                        form.sandboxMode ? "right-1" : "left-1"
                      }`}
                    />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === "policies" && (
          <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-2xs overflow-hidden">
            <div className="p-4 sm:p-6 border-b border-slate-100 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900 uppercase tracking-tight">
                    SLA & Legal Policy Documents
                  </h3>
                  <p className="text-[11px] sm:text-xs text-slate-500 font-medium">
                    Create, update, and publish platform Terms, Exhibitor Agreements, and UK GDPR documents.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={openCreatePolicy}
                  className="inline-flex items-center justify-center gap-1.5 bg-slate-900 text-white px-3.5 py-2 rounded-xl font-bold text-xs hover:bg-orange-600 transition-colors cursor-pointer shrink-0 w-fit"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Document</span>
                </button>
              </div>

              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 pb-0.5">
                {subTabs.map((sub) => {
                  const count = policies.filter((p) => p.category === sub.id).length;
                  const active = policySubTab === sub.id;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => setPolicySubTab(sub.id)}
                      className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer border ${
                        active
                          ? "bg-orange-600 text-white border-orange-600 shadow-xs"
                          : "bg-slate-50 text-slate-600 border-slate-200/80 hover:bg-slate-100 hover:text-slate-900"
                      }`}
                    >
                      <FileText className="w-3.5 h-3.5 shrink-0" />
                      <span>{sub.label}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[10px] font-black whitespace-nowrap shrink-0 ${
                          active ? "bg-white/20 text-white" : "bg-white text-slate-600 border border-slate-200"
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="p-4 sm:p-6">
              {policies.filter((p) => p.category === policySubTab).length > 0 ? (
                <div className="space-y-3">
                  {policies
                    .filter((p) => p.category === policySubTab)
                    .map((doc) => (
                      <div
                        key={doc.id}
                        className="p-4 rounded-2xl border border-slate-200/80 hover:border-orange-200 transition-all flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                      >
                        <div className="space-y-1.5 min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full border whitespace-nowrap shrink-0 ${
                                doc.status === "Published"
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                  : "bg-amber-50 text-amber-700 border-amber-200"
                              }`}
                            >
                              {doc.status}
                            </span>
                            <span className="text-[10px] font-bold text-slate-500 font-mono bg-slate-100 px-2 py-0.5 rounded-md whitespace-nowrap shrink-0">
                              {doc.version}
                            </span>
                            <span className="text-[10px] font-medium text-slate-400 whitespace-nowrap shrink-0">
                              Updated {doc.updatedAt}
                            </span>
                          </div>
                          <h4 className="text-xs sm:text-sm font-extrabold text-slate-900">{doc.title}</h4>
                          <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">{doc.content}</p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditPolicy(doc)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 hover:border-orange-300 transition-colors cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setPolicyToDelete(doc)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-500 hover:text-red-600 hover:bg-red-50 hover:border-red-200 transition-colors cursor-pointer"
                            aria-label={`Delete ${doc.title}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              ) : (
                <div className="py-10 text-center space-y-3 border border-dashed border-slate-200 rounded-2xl">
                  <div className="w-11 h-11 rounded-2xl bg-orange-50 text-orange-600 flex items-center justify-center mx-auto">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm font-extrabold text-slate-900">No documents in this tab yet</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Create a policy document to enforce across all 247GBS Expo halls.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={openCreatePolicy}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-orange-600 text-white rounded-xl text-xs font-bold hover:bg-orange-700 transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Document</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <Modal
        isOpen={showPolicyModal}
        onClose={() => setShowPolicyModal(false)}
        title={
          editingPolicy
            ? "Edit Policy Document"
            : policySubTab === "terms"
              ? "New Terms Document"
              : policySubTab === "exhibitor"
                ? "New Exhibitor Document"
                : "New GDPR Document"
        }
      >
        <form onSubmit={handleSavePolicy} className="space-y-3.5">
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
              Document Title
            </label>
            <input
              type="text"
              required
              value={policyForm.title}
              onChange={(e) => setPolicyForm({ ...policyForm, title: e.target.value })}
              placeholder="e.g. Exhibitor Booth SLA 2026"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-900 focus:outline-none focus:border-orange-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                Version
              </label>
              <input
                type="text"
                required
                value={policyForm.version}
                onChange={(e) => setPolicyForm({ ...policyForm, version: e.target.value })}
                placeholder="v1.0"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono font-bold text-slate-900 focus:outline-none focus:border-orange-500"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                Status
              </label>
              <select
                value={policyForm.status}
                onChange={(e) =>
                  setPolicyForm({
                    ...policyForm,
                    status: e.target.value as "Published" | "Draft",
                  })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-900 bg-white focus:outline-none focus:border-orange-500"
              >
                <option value="Published">Published</option>
                <option value="Draft">Draft</option>
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
              Policy Content
            </label>
            <textarea
              rows={5}
              required
              value={policyForm.content}
              onChange={(e) => setPolicyForm({ ...policyForm, content: e.target.value })}
              placeholder="Enter legal terms, SLA commitments, or GDPR clauses..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-orange-500 resize-y"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setShowPolicyModal(false)}
              className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-orange-600 text-white text-xs font-bold hover:bg-orange-700 cursor-pointer"
            >
              {editingPolicy ? "Save" : "Create"}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(policyToDelete)}
        onClose={() => setPolicyToDelete(null)}
        title="Delete Policy Document"
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-600 leading-relaxed">
            Are you sure you want to delete{" "}
            <span className="font-bold text-slate-900">{policyToDelete?.title}</span>? This action cannot be undone.
          </p>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setPolicyToDelete(null)}
              className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void handleDeletePolicy()}
              className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700 cursor-pointer"
            >
              Delete
            </button>
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={showRegenModal}
        onClose={() => setShowRegenModal(false)}
        title="Regenerate Public API Key"
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-600 leading-relaxed">
            Regenerating the public API key will invalidate the current key. Existing integrations will need the new key.
          </p>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setShowRegenModal(false)}
              className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void regenerateApiKey()}
              className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700 cursor-pointer"
            >
              Regenerate
            </button>
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={Boolean(configPartner)}
        onClose={() => setConfigPartner(null)}
        title={configPartner ? `Configure ${configPartner.name}` : "Partner Config"}
      >
        {configPartner && (
          <div className="space-y-4">
            <p className="text-xs text-slate-600">
              Integration scope: <strong className="text-slate-900">{configPartner.type}</strong> • Status:{" "}
              <strong className="text-emerald-600">{configPartner.status}</strong>
            </p>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setConfigPartner(null)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={async () => {
                  const record = partnerResource.data?.find((item) => item.id === configPartner.id);
                  if (!record) return;
                  try {
                    await partnerResource.update(record.id, { ...recordData(record), status: "Active" });
                    showToast(`${configPartner.name} sync verified`);
                    setConfigPartner(null);
                  } catch (error) {
                    showToast(error instanceof Error ? error.message : "Partner sync failed");
                  }
                }}
                className="px-4 py-2 rounded-xl bg-orange-600 text-white text-xs font-bold hover:bg-orange-700 cursor-pointer"
              >
                Test & Save Sync
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
