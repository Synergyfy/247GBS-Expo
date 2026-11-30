"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Settings,
  DollarSign,
  FileText,
  Globe,
  ShieldCheck,
  Save,
  Plus,
  Trash2,
  HelpCircle,
  Lock,
  Server,
  X,
  CheckCircle2
} from "lucide-react";
import { platformApi, type PlatformItem } from "@/lib/api";
import { usePlatformResource } from "@/lib/usePlatformResource";

interface TaxRule {
  code: string;
  name: string;
  desc: string;
  rate: string;
}

interface SecurityPolicy {
  label: string;
  desc: string;
  active: boolean;
}

interface RbacRole {
  role: string;
  perms: string;
}

interface Gateway {
  id: string;
  name: string;
  status: "Connected" | "Disconnected";
  desc: string;
}

interface ConfigForm {
  refundWindow: string;
  maxTickets: string;
  mfaEnforced: boolean;
  sessionTimeout: string;
  whitelistedIps: string[];
  securityPolicies: SecurityPolicy[];
  taxes: TaxRule[];
  platformFee: string;
  exhibitorCommission: string;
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

function readList<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

function mapGateway(record: PlatformItem): Gateway {
  const source = record as Record<string, unknown>;
  const status = readText(source, ["status"], record.status);
  return {
    id: record.id,
    name: readText(source, ["name", "title"], record.key ?? "Gateway"),
    status: status.toLowerCase().includes("connected") ? "Connected" : "Disconnected",
    desc: readText(source, ["description", "desc"], "Payment gateway record"),
  };
}

export default function ConfigurationPage() {
  const configResource = usePlatformResource<PlatformItem>("admin_config");
  const gatewayResource = usePlatformResource<PlatformItem>("payment_gateway");
  const [activeTab, setActiveTab] = useState("system");
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [ipInput, setIpInput] = useState("");
  const [showRbacModal, setShowRbacModal] = useState(false);
  const [showAddTaxModal, setShowAddTaxModal] = useState(false);
  const [newTax, setNewTax] = useState({ code: "", name: "", rate: "" });
  const [disconnectTarget, setDisconnectTarget] = useState<Gateway | null>(null);

  const [form, setForm] = useState<ConfigForm>({
    refundWindow: "",
    maxTickets: "",
    mfaEnforced: false,
    sessionTimeout: "",
    whitelistedIps: [],
    securityPolicies: [],
    taxes: [],
    platformFee: "",
    exhibitorCommission: "",
  });

  const adminConfig = useMemo(
    () => (configResource.data ?? []).find((item) => item.key === "default") ?? null,
    [configResource.data],
  );
  const gateways = useMemo(
    () => (gatewayResource.data ?? []).map(mapGateway),
    [gatewayResource.data],
  );
  const rbacRoles = adminConfig
    ? readList<RbacRole>((adminConfig as Record<string, unknown>).rbacRoles)
    : [];

  useEffect(() => {
    if (!adminConfig) return;
    const source = adminConfig as Record<string, unknown>;
    setForm({
      refundWindow: readText(source, ["refundWindowHours", "refundWindow"]),
      maxTickets: readText(source, ["maxTicketsPerUser"]),
      mfaEnforced: source.mfaEnforced === true,
      sessionTimeout: readText(source, ["sessionTimeoutMinutes", "sessionTimeout"]),
      whitelistedIps: readList<string>(source.whitelistedIps),
      securityPolicies: readList<SecurityPolicy>(source.securityPolicies),
      taxes: readList<TaxRule>(source.taxes),
      platformFee: readText(source, ["platformFee", "platformServiceFee"]),
      exhibitorCommission: readText(source, ["exhibitorCommission"]),
    });
  }, [adminConfig]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const patchForm = (patch: Partial<ConfigForm>) => {
    setForm((prev) => ({ ...prev, ...patch }));
  };

  const payload = (overrides: Partial<ConfigForm> = {}) => ({
    ...(adminConfig ? recordData(adminConfig) : {}),
    refundWindowHours: form.refundWindow,
    maxTicketsPerUser: form.maxTickets,
    mfaEnforced: form.mfaEnforced,
    sessionTimeoutMinutes: form.sessionTimeout,
    whitelistedIps: form.whitelistedIps,
    securityPolicies: form.securityPolicies,
    taxes: form.taxes,
    platformFee: form.platformFee,
    exhibitorCommission: form.exhibitorCommission,
    ...overrides,
  });

  const saveChanges = async () => {
    setIsSaving(true);
    try {
      if (adminConfig) {
        await configResource.update(adminConfig.id, payload());
      } else {
        await platformApi.create("admin_config", { key: "default", data: payload() });
        await configResource.reload();
      }
      showToast("System configuration saved");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Configuration save failed");
    } finally {
      setIsSaving(false);
    }
  };

  const savePatch = async (overrides: Partial<ConfigForm>) => {
    patchForm(overrides);
    const next = { ...form, ...overrides };
    const nextPayload = {
      ...(adminConfig ? recordData(adminConfig) : {}),
      refundWindowHours: next.refundWindow,
      maxTicketsPerUser: next.maxTickets,
      mfaEnforced: next.mfaEnforced,
      sessionTimeoutMinutes: next.sessionTimeout,
      whitelistedIps: next.whitelistedIps,
      securityPolicies: next.securityPolicies,
      taxes: next.taxes,
      platformFee: next.platformFee,
      exhibitorCommission: next.exhibitorCommission,
    };
    try {
      if (adminConfig) {
        await configResource.update(adminConfig.id, nextPayload);
      } else {
        await platformApi.create("admin_config", { key: "default", data: nextPayload });
        await configResource.reload();
      }
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Configuration update failed");
    }
  };

  const addIp = () => {
    const clean = ipInput.trim();
    if (!clean || form.whitelistedIps.includes(clean)) return;
    void savePatch({ whitelistedIps: [...form.whitelistedIps, clean] });
    setIpInput("");
  };

  const removeIp = (ip: string) => {
    void savePatch({ whitelistedIps: form.whitelistedIps.filter((item) => item !== ip) });
  };

  const togglePolicy = (index: number) => {
    void savePatch({
      securityPolicies: form.securityPolicies.map((item, i) =>
        i === index ? { ...item, active: !item.active } : item,
      ),
    });
  };

  const addTax = () => {
    if (!newTax.code.trim() || !newTax.name.trim()) return;
    void savePatch({
      taxes: [
        ...form.taxes,
        {
          code: newTax.code.trim(),
          name: newTax.name.trim(),
          desc: "Custom regional tax rate",
          rate: newTax.rate.trim() || "0%",
        },
      ],
    });
    setNewTax({ code: "", name: "", rate: "" });
    setShowAddTaxModal(false);
  };

  const setGatewayStatus = async (target: Gateway, status: "Connected" | "Disconnected") => {
    const record = gatewayResource.data?.find((item) => item.id === target.id);
    if (!record) return;
    try {
      await gatewayResource.update(record.id, { ...recordData(record), status });
      showToast(`${target.name} ${status.toLowerCase()}`);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Gateway update failed");
    }
  };

  const error = configResource.error ?? gatewayResource.error;
  const tabs = [
    { id: "system", label: "System Rules", icon: <Settings className="w-4 h-4" /> },
    { id: "financial", label: "Finance & Tax", icon: <DollarSign className="w-4 h-4" /> },
    { id: "security", label: "Security", icon: <Lock className="w-4 h-4" /> },
    { id: "gateways", label: "Payment Gateways", icon: <Globe className="w-4 h-4" /> },
  ];

  return (
    <div className="max-w-7xl mx-auto space-y-5 sm:space-y-6 relative">
      {toastMessage && (
        <div className="fixed top-20 sm:top-24 right-4 sm:right-6 z-[9999] bg-slate-900/95 backdrop-blur-md text-white px-3.5 py-2.5 rounded-xl shadow-xl border border-white/10 flex items-center gap-2.5 max-w-xs sm:max-w-sm pointer-events-auto animate-in fade-in slide-in-from-top-2">
          <div className="w-5 h-5 rounded-lg bg-orange-600 flex items-center justify-center shrink-0 text-white">
            <CheckCircle2 className="w-3.5 h-3.5" />
          </div>
          <p className="text-xs font-semibold flex-1 leading-tight">{toastMessage}</p>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="text-slate-400 hover:text-white p-0.5 rounded cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-sm sm:text-base lg:text-lg font-extrabold text-slate-900 tracking-tight uppercase">
            System Configuration
          </h1>
          <p className="text-[11px] sm:text-xs text-slate-500 font-medium">
            Global system parameters, RBAC permissions, and operational policies.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void saveChanges()}
          disabled={isSaving}
          className="inline-flex items-center gap-1.5 bg-orange-600 text-white px-4 py-2.5 sm:px-6 sm:py-3 rounded-xl font-bold text-xs sm:text-sm hover:bg-orange-700 transition-all shadow-md w-fit shrink-0 cursor-pointer disabled:opacity-75"
        >
          <Save className="w-4 h-4" />
          <span>{isSaving ? "Saving..." : "Save Changes"}</span>
        </button>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 pb-1">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-3.5 py-2 rounded-xl font-bold text-xs flex items-center gap-1.5 shrink-0 transition-all ${
              activeTab === tab.id
                ? "bg-orange-600 text-white shadow-xs"
                : "bg-white border border-slate-200/80 text-slate-600 hover:bg-slate-50"
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {error && <p className="text-xs font-bold text-red-600">{error}</p>}

      <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
        {activeTab === "system" && (
          <div className="p-4 sm:p-6 lg:p-8 space-y-5">
            <h3 className="text-sm sm:text-base font-extrabold text-slate-900 border-b border-slate-100 pb-3 uppercase tracking-tight">
              Ticket & Access Rules
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
              <div>
                <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5 mb-1.5">
                  Refund Window (Hours) <HelpCircle className="w-3.5 h-3.5 text-slate-400" />
                </label>
                <input
                  type="number"
                  value={form.refundWindow}
                  onChange={(e) => patchForm({ refundWindow: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:border-orange-500 outline-none text-sm font-bold"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1.5">
                  Max Tickets Per User
                </label>
                <input
                  type="number"
                  value={form.maxTickets}
                  onChange={(e) => patchForm({ maxTickets: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:border-orange-500 outline-none text-sm font-bold"
                />
              </div>
            </div>
          </div>
        )}

        {activeTab === "security" && (
          <div className="p-4 sm:p-6 lg:p-8 space-y-6">
            <section className="space-y-4">
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900 border-b border-slate-100 pb-3 flex items-center gap-2 uppercase tracking-tight">
                <ShieldCheck className="w-4 h-4 text-orange-600" /> Access Control & MFA
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 divide-y md:divide-y-0 border-b border-slate-100 pb-5">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-bold text-slate-900 text-xs sm:text-sm">MFA Enforcement</p>
                      <p className="text-[11px] text-slate-500">Mandatory for all Admin roles</p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={form.mfaEnforced}
                      onClick={() => void savePatch({ mfaEnforced: !form.mfaEnforced })}
                      className={`w-11 h-6 rounded-full relative cursor-pointer transition-colors ${
                        form.mfaEnforced ? "bg-orange-600" : "bg-slate-200"
                      }`}
                    >
                      <div
                        className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all ${
                          form.mfaEnforced ? "right-1" : "left-1"
                        }`}
                      />
                    </button>
                  </div>
                  <div className="flex items-center justify-between pt-2">
                    <p className="font-bold text-slate-900 text-xs sm:text-sm">
                      Session Timeout (Minutes)
                    </p>
                    <input
                      type="number"
                      value={form.sessionTimeout}
                      onChange={(e) => patchForm({ sessionTimeout: e.target.value })}
                      className="w-20 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-center outline-none"
                    />
                  </div>
                </div>

                <div className="pt-4 md:pt-0">
                  <p className="font-bold text-slate-900 text-xs sm:text-sm mb-2">
                    IP Restrictions (Whitelist)
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={ipInput}
                      onChange={(e) => setIpInput(e.target.value)}
                      placeholder="Add IP Address (e.g. 192.168.1.1)"
                      className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs outline-none focus:border-orange-500"
                    />
                    <button
                      type="button"
                      onClick={addIp}
                      className="bg-slate-900 text-white px-3 rounded-xl hover:bg-orange-600 cursor-pointer"
                      aria-label="Add IP address"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {form.whitelistedIps.map((ip) => (
                      <span
                        key={ip}
                        className="bg-slate-100 px-2.5 py-1 rounded-lg text-[10px] font-bold text-slate-700 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                      >
                        {ip}
                        <button
                          type="button"
                          onClick={() => removeIp(ip)}
                          className="hover:text-red-500 cursor-pointer"
                          aria-label={`Remove ${ip}`}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                    {form.whitelistedIps.length === 0 && (
                      <p className="text-[11px] text-slate-400">No IP addresses whitelisted.</p>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <div>
                  <p className="font-bold text-slate-900 text-xs sm:text-sm flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-orange-600" /> RBAC Permission Matrix
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Manage permissions for platform admin roles.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowRbacModal(true)}
                  className="text-xs font-black text-orange-600 hover:underline shrink-0 cursor-pointer"
                >
                  Configure &rarr;
                </button>
              </div>
            </section>

            <section className="space-y-3 pt-4 border-t border-slate-100">
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900 pb-2 flex items-center gap-2 uppercase tracking-tight">
                <Server className="w-4 h-4 text-orange-600" /> Infrastructure Security
              </h3>
              <div className="divide-y divide-slate-100">
                {form.securityPolicies.map((policy, i) => (
                  <div key={`${policy.label}-${i}`} className="flex items-center justify-between py-3">
                    <div>
                      <p className="font-bold text-slate-900 text-xs sm:text-sm">{policy.label}</p>
                      <p className="text-[11px] text-slate-500">{policy.desc}</p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={policy.active}
                      onClick={() => togglePolicy(i)}
                      className={`w-10 h-5 rounded-full relative cursor-pointer transition-colors shrink-0 ${
                        policy.active ? "bg-orange-600" : "bg-slate-200"
                      }`}
                    >
                      <div
                        className={`absolute top-1 w-3 h-3 bg-white rounded-full transition-all ${
                          policy.active ? "right-1" : "left-1"
                        }`}
                      />
                    </button>
                  </div>
                ))}
                {form.securityPolicies.length === 0 && (
                  <p className="py-4 text-xs text-slate-500">No infrastructure policies stored.</p>
                )}
              </div>
            </section>
          </div>
        )}

        {activeTab === "financial" && (
          <div className="p-4 sm:p-6 lg:p-8 space-y-6">
            <section className="space-y-4">
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900 border-b border-slate-100 pb-3 uppercase tracking-tight">
                Commission & Fees
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1.5">
                    Platform Service Fee (%)
                  </label>
                  <input
                    type="text"
                    value={form.platformFee}
                    onChange={(e) => patchForm({ platformFee: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:border-orange-500 outline-none text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1.5">
                    Exhibitor Commission (%)
                  </label>
                  <input
                    type="text"
                    value={form.exhibitorCommission}
                    onChange={(e) => patchForm({ exhibitorCommission: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:border-orange-500 outline-none text-sm font-bold"
                  />
                </div>
              </div>
            </section>

            <section className="space-y-4 pt-4 border-t border-slate-100">
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900 uppercase tracking-tight">
                Tax Configuration
              </h3>
              <div className="divide-y divide-slate-100 border-y border-slate-100">
                {form.taxes.map((tx, idx) => (
                  <div key={`${tx.code}-${idx}`} className="flex items-center justify-between py-3">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 bg-orange-50 text-orange-600 rounded-xl flex items-center justify-center font-black text-xs shrink-0">
                        {tx.code}
                      </div>
                      <div>
                        <p className="font-bold text-xs sm:text-sm text-slate-900">{tx.name}</p>
                        <p className="text-[11px] text-slate-500">{tx.desc}</p>
                      </div>
                    </div>
                    <span className="font-black text-sm text-slate-900 whitespace-nowrap shrink-0">{tx.rate}</span>
                  </div>
                ))}
                {form.taxes.length === 0 && (
                  <p className="py-4 text-xs text-slate-500">No tax jurisdictions stored.</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setShowAddTaxModal(true)}
                className="w-full py-2.5 border border-dashed border-slate-300 rounded-xl text-slate-500 font-bold text-xs hover:border-orange-300 hover:text-orange-600 transition-all inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Tax Jurisdiction
              </button>
            </section>
          </div>
        )}

        {activeTab === "gateways" && (
          <div className="p-4 sm:p-6 lg:p-8 space-y-4">
            <h3 className="text-sm sm:text-base font-extrabold text-slate-900 border-b border-slate-100 pb-3 uppercase tracking-tight">
              Connected Payment Gateways
            </h3>
            <div className="divide-y divide-slate-100">
              {gateways.map((gw) => (
                <div
                  key={gw.id}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <h4 className="font-bold text-sm text-slate-900">{gw.name}</h4>
                      <span
                        className={`text-[10px] font-black uppercase tracking-wider whitespace-nowrap shrink-0 ${
                          gw.status === "Connected" ? "text-emerald-600" : "text-slate-400"
                        }`}
                      >
                        {gw.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">{gw.desc}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (gw.status === "Connected") {
                        setDisconnectTarget(gw);
                      } else {
                        void setGatewayStatus(gw, "Connected");
                      }
                    }}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all w-fit shrink-0 cursor-pointer ${
                      gw.status === "Connected"
                        ? "bg-white text-red-600 border border-red-200 hover:bg-red-50"
                        : "bg-slate-900 text-white hover:bg-orange-600"
                    }`}
                  >
                    {gw.status === "Connected" ? "Disconnect" : "Connect Gateway"}
                  </button>
                </div>
              ))}
              {gateways.length === 0 && (
                <p className="py-4 text-xs text-slate-500">No payment gateways stored.</p>
              )}
            </div>
          </div>
        )}
      </div>

      {showRbacModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md border border-slate-200 shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900">RBAC Permission Matrix</h3>
              <button
                type="button"
                onClick={() => setShowRbacModal(false)}
                className="w-7 h-7 rounded-lg text-slate-400 hover:bg-slate-100 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="divide-y divide-slate-100 text-xs">
              {rbacRoles.map((r, i) => (
                <div key={`${r.role}-${i}`} className="py-2.5 flex justify-between gap-2">
                  <span className="font-bold text-slate-900">{r.role}</span>
                  <span className="text-slate-500 text-right">{r.perms}</span>
                </div>
              ))}
              {rbacRoles.length === 0 && (
                <p className="py-4 text-xs text-slate-500">No RBAC roles stored.</p>
              )}
            </div>
            <div className="flex justify-end pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowRbacModal(false)}
                className="px-4 py-2 rounded-xl bg-orange-600 text-white text-xs font-bold hover:bg-orange-700 cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {showAddTaxModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-sm border border-slate-200 shadow-2xl p-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900">Add Tax Jurisdiction</h3>
              <button
                type="button"
                onClick={() => setShowAddTaxModal(false)}
                className="w-7 h-7 rounded-lg text-slate-400 hover:bg-slate-100 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              placeholder="Country Code (e.g. EU, US)"
              value={newTax.code}
              onChange={(e) => setNewTax({ ...newTax, code: e.target.value.toUpperCase() })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs outline-none focus:border-orange-500"
            />
            <input
              type="text"
              placeholder="Tax Name (e.g. EU VAT)"
              value={newTax.name}
              onChange={(e) => setNewTax({ ...newTax, name: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs outline-none focus:border-orange-500"
            />
            <input
              type="text"
              placeholder="Rate (e.g. 19%)"
              value={newTax.rate}
              onChange={(e) => setNewTax({ ...newTax, rate: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs outline-none focus:border-orange-500"
            />
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowAddTaxModal(false)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={addTax}
                className="px-4 py-2 rounded-xl bg-orange-600 text-white text-xs font-bold hover:bg-orange-700 cursor-pointer"
              >
                Add
              </button>
            </div>
          </div>
        </div>
      )}

      {disconnectTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-sm border border-slate-200 shadow-2xl p-5 space-y-4">
            <h3 className="text-sm font-extrabold text-slate-900">Disconnect Payment Gateway</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Are you sure you want to disconnect{" "}
              <strong className="text-slate-900">{disconnectTarget.name}</strong>? Live checkout transactions using this gateway will be paused.
            </p>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setDisconnectTarget(null)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  void setGatewayStatus(disconnectTarget, "Disconnected");
                  setDisconnectTarget(null);
                }}
                className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700 cursor-pointer"
              >
                Disconnect
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
