"use client";

import React, { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search,
  MoreVertical,
  Mail,
  User,
  Ticket,
  CreditCard,
  History,
  ChevronLeft,
  ChevronRight,
  ArrowUpRight,
  MapPin,
  Award,
  X,
  CheckCircle2,
  QrCode,
  Download,
  ShieldAlert,
  Send
} from "lucide-react";
import Modal from "@/app/component/Modal";
import { platformApi, type PlatformItem } from "@/lib/api";
import { usePlatformResource } from "@/lib/usePlatformResource";

interface Visitor {
  id: string;
  name: string;
  email: string;
  type: "Guest" | "Standard" | "VIP";
  country: string;
  joinDate: string;
  ticketsPurchased: number;
  totalSpent: string;
  lastActive: string;
  revoked: boolean;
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

function formatCurrency(value: number): string {
  return `£${value.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function mapVisitor(record: PlatformItem): Visitor {
  const source = record as Record<string, unknown>;
  const tier = readText(source, ["type", "tier", "passTier"], "Guest");
  const spent = readNumber(source, ["totalSpent", "spend", "revenue"]);
  return {
    id: record.id,
    name: readText(source, ["name", "attendee", "fullName"], record.key ?? "Visitor"),
    email: readText(source, ["email", "emailAddress"], "—"),
    type: tier === "VIP" || tier === "Standard" ? tier : "Guest",
    country: readText(source, ["country", "location"], "—"),
    joinDate: readText(source, ["joinDate", "createdAt"], "—"),
    ticketsPurchased: readNumber(source, ["ticketsPurchased", "tickets", "orders"]),
    totalSpent: formatCurrency(spent),
    lastActive: readText(source, ["lastActive", "lastSeen", "updatedAt"], "—"),
    revoked: source.revoked === true || record.status === "Revoked",
  };
}

function downloadFile(name: string, content: string) {
  const blob = new Blob([content], { type: "text/plain" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  URL.revokeObjectURL(url);
}

export default function AdminVisitorsPage() {
  const visitorResource = usePlatformResource<PlatformItem>("visitor");

  const [searchTerm, setSearchTerm] = useState("");
  const [typeFilter, setTypeFilter] = useState("All");
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedVisitorForDossier, setSelectedVisitorForDossier] = useState<Visitor | null>(null);
  const [resendConfirmVisitor, setResendConfirmVisitor] = useState<Visitor | null>(null);
  const [tierConfirmState, setTierConfirmState] = useState<{
    visitor: Visitor;
    newType: Visitor["type"];
  } | null>(null);
  const [revokeConfirmVisitor, setRevokeConfirmVisitor] = useState<Visitor | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const visitors = useMemo(
    () => (visitorResource.data ?? []).map(mapVisitor),
    [visitorResource.data],
  );

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (!target.closest(".visitor-menu-container")) {
        setActiveMenuId(null);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const filteredVisitors = visitors.filter((visitor) => {
    const matchesSearch =
      visitor.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      visitor.email.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesType = typeFilter === "All" || visitor.type === typeFilter;
    return matchesSearch && matchesType;
  });

  const pageSize = 10;
  const totalPages = Math.max(1, Math.ceil(filteredVisitors.length / pageSize));
  const page = Math.min(currentPage, totalPages);
  const pagedVisitors = filteredVisitors.slice((page - 1) * pageSize, page * pageSize);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, typeFilter]);

  const ticketRevenue = visitors.reduce((sum, visitor) => {
    const value = Number(visitor.totalSpent.replace(/[^\d.]/g, ""));
    return sum + (Number.isFinite(value) ? value : 0);
  }, 0);
  const activePasses = visitors.filter((visitor) => !visitor.revoked).length;
  const repeatVisitors = visitors.filter((visitor) => visitor.ticketsPurchased > 1).length;
  const retentionRate =
    visitors.length === 0 ? 0 : Math.round((repeatVisitors / visitors.length) * 100);

  const stats = [
    {
      label: "Total Visitors",
      val: visitors.length.toLocaleString("en-GB"),
      sub: visitors.length === 0 ? "No registrations" : "Registered visitors",
      icon: <User className="w-4 h-4 text-slate-400 shrink-0" />,
    },
    {
      label: "Ticket Revenue",
      val: formatCurrency(ticketRevenue),
      sub: ticketRevenue === 0 ? "No revenue recorded" : "Recorded revenue",
      icon: <CreditCard className="w-4 h-4 text-slate-400 shrink-0" />,
    },
    {
      label: "Active Passes",
      val: activePasses.toLocaleString("en-GB"),
      sub: activePasses === 0 ? "No active passes" : "Active passes",
      icon: <Award className="w-4 h-4 text-slate-400 shrink-0" />,
    },
    {
      label: "Repeat Rate",
      val: `${retentionRate}%`,
      sub: visitors.length === 0 ? "No retention data" : `${repeatVisitors} returning`,
      icon: <History className="w-4 h-4 text-slate-400 shrink-0" />,
    },
  ];

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const updateVisitor = async (visitor: Visitor, patch: Record<string, unknown>, message: string) => {
    const record = visitorResource.data?.find((item) => item.id === visitor.id);
    if (!record) return;
    try {
      await visitorResource.update(visitor.id, { ...recordData(record), ...patch });
      setActiveMenuId(null);
      showToast(message);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Visitor update failed");
    }
  };

  const handleConfirmTierChange = () => {
    if (!tierConfirmState) return;
    const { visitor, newType } = tierConfirmState;
    void updateVisitor(
      visitor,
      { type: newType, passTier: newType },
      `${visitor.name}'s pass updated to ${newType}`,
    );
    setTierConfirmState(null);
  };

  const handleConfirmRevoke = () => {
    if (!revokeConfirmVisitor) return;
    const nextRevoked = !revokeConfirmVisitor.revoked;
    void updateVisitor(
      revokeConfirmVisitor,
      { revoked: nextRevoked, status: nextRevoked ? "Revoked" : "Active" },
      nextRevoked
        ? `Pass revoked for ${revokeConfirmVisitor.name}`
        : `Pass reactivated for ${revokeConfirmVisitor.name}`,
    );
    setRevokeConfirmVisitor(null);
  };

  const handleResendPass = async () => {
    if (!resendConfirmVisitor) return;
    const visitor = resendConfirmVisitor;
    try {
      await platformApi.create("notification", {
        key: `pass-resend-${visitor.id}-${Date.now()}`,
        ownerId: visitor.id,
        status: "Sent",
        data: {
          title: "Your 247GBS access pass",
          message: `Updated access pass dispatched to ${visitor.email}.`,
          category: "event",
          href: "/dashboard/customer/tickets",
          read: false,
          createdAt: new Date().toLocaleDateString("en-GB", {
            day: "numeric",
            month: "short",
            year: "numeric",
          }),
        },
      });
      showToast(`Pass confirmation dispatched to ${visitor.email}`);
      setResendConfirmVisitor(null);
      setActiveMenuId(null);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Pass email dispatch failed");
    }
  };

  const downloadPass = (visitor: Visitor) => {
    const content = [
      "247GBS Digital Expo Access Pass",
      `Reference: ${visitor.id.toUpperCase()}-SECURE-QR`,
      `Attendee: ${visitor.name}`,
      `Email: ${visitor.email}`,
      `Tier: ${visitor.type}`,
      `Country: ${visitor.country}`,
      `Status: ${visitor.revoked ? "REVOKED" : "ACTIVE"}`,
    ].join("\n");
    downloadFile(`247gbs-pass-${visitor.id}.txt`, content);
    showToast(`QR Pass downloaded for ${visitor.name}`);
    setSelectedVisitorForDossier(null);
  };

  return (
    <div className="max-w-7xl mx-auto space-y-4 sm:space-y-6 relative">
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

      <div>
        <h1 className="text-sm sm:text-base lg:text-lg font-extrabold text-slate-900 tracking-tight uppercase">
          Attendees &amp; Visitors
        </h1>
        <p className="text-[11px] sm:text-xs text-slate-500 font-medium">
          Monitor attendee registrations, season pass redemptions, and platform engagement.
        </p>
      </div>

      <div>
        <div className="flex lg:grid lg:grid-cols-4 gap-2.5 sm:gap-4 overflow-x-auto no-scrollbar snap-x snap-mandatory -mx-4 px-4 sm:mx-0 sm:px-0 pb-1">
          {stats.map((stat, i) => (
            <div
              key={i}
              className="w-[46%] min-w-[150px] sm:w-[180px] lg:w-auto shrink-0 snap-start bg-white p-3 sm:p-4 rounded-2xl border border-slate-200/80 shadow-2xs flex flex-col justify-between"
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

      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
          <input
            type="text"
            placeholder="Filter by visitor name or email..."
            className="w-full pl-9 pr-8 py-2 bg-white border border-slate-200/80 rounded-xl focus:outline-none focus:border-orange-500 text-xs sm:text-sm font-medium shadow-2xs"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 pb-0.5 md:pb-0">
          {["All", "VIP", "Standard", "Guest"].map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => setTypeFilter(type)}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
                typeFilter === type
                  ? "bg-orange-600 text-white shadow-xs"
                  : "bg-white border border-slate-200/80 text-slate-600 hover:bg-slate-50"
              }`}
            >
              {type}
            </button>
          ))}
        </div>
      </div>

      {visitorResource.error && (
        <p className="text-xs font-bold text-red-600">{visitorResource.error}</p>
      )}

      <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-xs overflow-visible">
        <div className="hidden md:block overflow-x-visible">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-100">
                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                  Visitor Profile
                </th>
                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                  Pass Tier
                </th>
                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                  Engagement
                </th>
                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                  Last Active
                </th>
                <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pagedVisitors.map((visitor) => (
                <tr key={visitor.id} className="hover:bg-slate-50/60 transition-colors">
                  <td className="px-6 py-4">
                    <p className="font-extrabold text-sm text-slate-900 leading-tight">
                      {visitor.name}
                      {visitor.revoked && (
                        <span className="ml-2 text-[10px] font-bold text-red-600 bg-red-50 px-2 py-0.5 rounded-md whitespace-nowrap shrink-0">
                          Revoked
                        </span>
                      )}
                    </p>
                    <p className="text-[11px] font-medium text-slate-400 mt-0.5 flex items-center gap-1">
                      <Mail className="w-3 h-3" /> {visitor.email}
                    </p>
                  </td>
                  <td className="px-6 py-4">
                    <span
                      className={`text-xs font-black uppercase tracking-wider whitespace-nowrap shrink-0 ${
                        visitor.type === "VIP"
                          ? "text-purple-600"
                          : visitor.type === "Standard"
                            ? "text-blue-600"
                            : "text-slate-500"
                      }`}
                    >
                      {visitor.type}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex gap-6">
                      <div>
                        <span className="text-[9px] font-black text-slate-400 uppercase block">
                          Tickets
                        </span>
                        <div className="flex items-center gap-1">
                          <Ticket className="w-3.5 h-3.5 text-orange-500" />
                          <span className="text-xs font-black text-slate-900">
                            {visitor.ticketsPurchased}
                          </span>
                        </div>
                      </div>
                      <div>
                        <span className="text-[9px] font-black text-slate-400 uppercase block">
                          Spent
                        </span>
                        <span className="text-xs font-black text-slate-900">
                          {visitor.totalSpent}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <p className="text-xs font-bold text-slate-700">{visitor.lastActive}</p>
                    <div className="flex items-center gap-1 text-[10px] font-medium text-slate-400 mt-0.5">
                      <MapPin className="w-3 h-3" /> {visitor.country}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-1.5 relative visitor-menu-container">
                      <button
                        type="button"
                        onClick={() => setSelectedVisitorForDossier(visitor)}
                        className="p-2 bg-white border border-slate-200/80 rounded-lg text-slate-500 hover:text-orange-600 hover:border-orange-200 transition-all cursor-pointer"
                        title="View Attendee Dossier"
                      >
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setActiveMenuId(activeMenuId === visitor.id ? null : visitor.id)
                        }
                        className={`p-2 rounded-lg transition-all cursor-pointer ${
                          activeMenuId === visitor.id
                            ? "bg-orange-600 text-white"
                            : "bg-white border border-slate-200/80 text-slate-500 hover:text-orange-600"
                        }`}
                        title="More Options"
                      >
                        <MoreVertical className="w-3.5 h-3.5" />
                      </button>

                      {activeMenuId === visitor.id && (
                        <div className="absolute right-0 top-full mt-1.5 z-40 bg-white border border-slate-200 rounded-2xl shadow-xl w-56 p-2 space-y-2 text-left animate-in fade-in zoom-in-95">
                          <div>
                            <label className="block text-[10px] font-bold text-slate-400 uppercase px-2 mb-1">
                              Pass Tier
                            </label>
                            <select
                              value={visitor.type}
                              onChange={(e) => {
                                const newType = e.target.value as Visitor["type"];
                                setTierConfirmState({ visitor, newType });
                                setActiveMenuId(null);
                              }}
                              className="w-full text-xs font-bold text-slate-800 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 focus:outline-none focus:border-orange-500 cursor-pointer"
                            >
                              <option value="Guest">Guest</option>
                              <option value="Standard">Standard Pass</option>
                              <option value="VIP">VIP All-Access</option>
                            </select>
                          </div>

                          <div className="pt-1.5 border-t border-slate-100 space-y-1">
                            <button
                              type="button"
                              onClick={() => {
                                setResendConfirmVisitor(visitor);
                                setActiveMenuId(null);
                              }}
                              className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-bold text-slate-700 hover:bg-orange-50 hover:text-orange-600 transition-colors cursor-pointer text-left"
                            >
                              <Mail className="w-3.5 h-3.5 text-orange-600" />
                              <span>Resend Pass Email</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRevokeConfirmVisitor(visitor);
                                setActiveMenuId(null);
                              }}
                              className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-bold text-red-600 hover:bg-red-50 transition-colors cursor-pointer text-left"
                            >
                              <ShieldAlert className="w-3.5 h-3.5 text-red-600" />
                              <span>{visitor.revoked ? "Reactivate Pass" : "Revoke Pass"}</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {pagedVisitors.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center">
                    <User className="w-7 h-7 text-slate-300 mx-auto mb-2" />
                    <p className="text-sm font-bold text-slate-900">No visitors found</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Registered attendees will appear here.
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="md:hidden divide-y divide-slate-100 overflow-visible">
          {pagedVisitors.map((visitor) => (
            <div key={visitor.id} className="p-4 space-y-2 relative visitor-menu-container">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-extrabold text-sm text-slate-900 truncate">
                    {visitor.name}
                    {visitor.revoked && (
                      <span className="ml-1.5 text-[9px] font-bold text-red-600 bg-red-50 px-1.5 py-0.5 rounded whitespace-nowrap shrink-0">
                        Revoked
                      </span>
                    )}
                  </p>
                  <p className="text-xs font-medium text-slate-500 truncate mt-0.5">
                    {visitor.email}
                  </p>
                </div>
                <span
                  className={`text-[11px] font-black uppercase tracking-wider shrink-0 ${
                    visitor.type === "VIP"
                      ? "text-purple-600"
                      : visitor.type === "Standard"
                        ? "text-blue-600"
                        : "text-slate-500"
                  }`}
                >
                  {visitor.type}
                </span>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                <div className="flex items-center gap-2.5">
                  <span className="text-slate-500 flex items-center gap-1 font-semibold">
                    <MapPin className="w-3 h-3 text-slate-400" /> {visitor.country}
                  </span>
                  <span className="text-slate-300">•</span>
                  <span className="font-bold text-slate-700">
                    {visitor.ticketsPurchased} Tickets
                  </span>
                  <span className="text-slate-300">•</span>
                  <span className="font-black text-slate-900">{visitor.totalSpent}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedVisitorForDossier(visitor)}
                    className="p-1.5 bg-slate-100 rounded-lg text-slate-600 hover:text-orange-600 cursor-pointer"
                    aria-label="Inspect Visitor"
                  >
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveMenuId(activeMenuId === visitor.id ? null : visitor.id)
                    }
                    className="p-1.5 bg-slate-100 rounded-lg text-slate-600 hover:text-orange-600 cursor-pointer"
                    aria-label="Visitor Options"
                  >
                    <MoreVertical className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {activeMenuId === visitor.id && (
                <div className="mt-2 p-2 bg-slate-50 border border-slate-200 rounded-xl space-y-2 text-left animate-in fade-in">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase px-1 mb-1">
                      Switch Pass Tier
                    </label>
                    <select
                      value={visitor.type}
                      onChange={(e) => {
                        const newType = e.target.value as Visitor["type"];
                        setTierConfirmState({ visitor, newType });
                        setActiveMenuId(null);
                      }}
                      className="w-full text-xs font-bold text-slate-800 bg-white border border-slate-200 rounded-lg px-2 py-1.5 cursor-pointer"
                    >
                      <option value="Guest">Guest</option>
                      <option value="Standard">Standard Pass</option>
                      <option value="VIP">VIP All-Access</option>
                    </select>
                  </div>

                  <div className="pt-1.5 border-t border-slate-200 flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setResendConfirmVisitor(visitor);
                        setActiveMenuId(null);
                      }}
                      className="flex-1 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-700 hover:bg-orange-50 hover:text-orange-600 cursor-pointer text-center"
                    >
                      Resend Pass
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRevokeConfirmVisitor(visitor);
                        setActiveMenuId(null);
                      }}
                      className="flex-1 py-1.5 bg-red-50 border border-red-200 rounded-lg text-xs font-bold text-red-600 hover:bg-red-100 cursor-pointer text-center"
                    >
                      {visitor.revoked ? "Reactivate" : "Revoke"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
          {pagedVisitors.length === 0 && (
            <div className="py-12 text-center px-4">
              <User className="w-7 h-7 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-bold text-slate-900">No visitors found</p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Registered attendees will appear here.
              </p>
            </div>
          )}
        </div>

        <div className="px-4 sm:px-6 py-3.5 bg-slate-50/80 border-t border-slate-100 flex items-center justify-between gap-3">
          <p className="text-xs font-bold text-slate-500">
            Showing {filteredVisitors.length === 0 ? 0 : (page - 1) * pageSize + 1}-
            {Math.min(page * pageSize, filteredVisitors.length)} of {filteredVisitors.length} visitors
          </p>
          <div className="flex gap-1.5">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
              className="flex items-center gap-1 px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-600 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> Prev
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
              className="flex items-center gap-1 px-3 py-1.5 bg-slate-900 text-white rounded-lg text-xs font-bold disabled:opacity-40 cursor-pointer"
            >
              Next <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      <Modal
        isOpen={Boolean(selectedVisitorForDossier)}
        onClose={() => setSelectedVisitorForDossier(null)}
        title="Attendee Dossier"
      >
        {selectedVisitorForDossier && (
          <div className="space-y-4">
            <p className="text-xs text-slate-500">
              {selectedVisitorForDossier.name} ({selectedVisitorForDossier.email})
            </p>

            <div className="bg-slate-900 rounded-2xl p-4 text-white text-center space-y-2">
              <div className="w-20 h-20 bg-white rounded-xl mx-auto flex items-center justify-center text-slate-900 shadow-md">
                <QrCode className="w-14 h-14 text-slate-900" />
              </div>
              <div>
                <p className="text-[11px] font-black uppercase text-orange-400 tracking-wider">
                  247GBS Verified Pass
                </p>
                <p className="text-xs font-mono font-bold text-slate-300">
                  {selectedVisitorForDossier.id.toUpperCase()}-SECURE-QR
                </p>
              </div>
              <p className="text-[10px] text-slate-400">
                {selectedVisitorForDossier.revoked
                  ? "PASS STATUS: REVOKED BY ADMIN"
                  : "PASS STATUS: ACTIVE & SCANNABLE"}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                <span className="text-[10px] text-slate-400 font-bold uppercase block">Tier</span>
                <span className="font-extrabold text-slate-900">
                  {selectedVisitorForDossier.type} Pass
                </span>
              </div>
              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                <span className="text-[10px] text-slate-400 font-bold uppercase block">Country</span>
                <span className="font-extrabold text-slate-900">
                  {selectedVisitorForDossier.country}
                </span>
              </div>
              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                <span className="text-[10px] text-slate-400 font-bold uppercase block">
                  Tickets Purchased
                </span>
                <span className="font-black text-orange-600">
                  {selectedVisitorForDossier.ticketsPurchased} Passes
                </span>
              </div>
              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                <span className="text-[10px] text-slate-400 font-bold uppercase block">
                  Total Spend
                </span>
                <span className="font-black text-slate-900">
                  {selectedVisitorForDossier.totalSpent}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setSelectedVisitorForDossier(null)}
                className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => downloadPass(selectedVisitorForDossier)}
                className="px-4 py-2 bg-orange-600 text-white rounded-xl text-xs font-bold hover:bg-orange-700 transition-colors inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Pass</span>
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        isOpen={Boolean(resendConfirmVisitor)}
        onClose={() => setResendConfirmVisitor(null)}
        title="Resend Ticket Pass"
        maxWidth="md"
      >
        {resendConfirmVisitor && (
          <div className="space-y-4">
            <p className="text-xs text-slate-500 font-medium mt-1 leading-relaxed">
              Dispatch an updated access pass and QR code to &ldquo;{resendConfirmVisitor.email}&rdquo;?
            </p>
            <div className="flex items-center justify-end gap-2 pt-4 mt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setResendConfirmVisitor(null)}
                className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleResendPass()}
                className="px-4 py-2 bg-orange-600 text-white rounded-xl text-xs font-bold hover:bg-orange-700 transition-colors inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Send Email</span>
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        isOpen={Boolean(tierConfirmState)}
        onClose={() => setTierConfirmState(null)}
        title="Change Pass Tier"
        maxWidth="md"
      >
        {tierConfirmState && (
          <div className="space-y-4">
            <p className="text-xs text-slate-500 font-medium mt-1 leading-relaxed">
              Are you sure you want to change &ldquo;{tierConfirmState.visitor.name}&rdquo; from{" "}
              <span className="font-bold text-slate-700">{tierConfirmState.visitor.type}</span> to{" "}
              <span className="font-bold text-orange-600">{tierConfirmState.newType}</span>?
            </p>
            <div className="flex items-center justify-end gap-2 pt-4 mt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setTierConfirmState(null)}
                className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmTierChange}
                className="px-4 py-2 bg-orange-600 text-white rounded-xl text-xs font-bold hover:bg-orange-700 transition-colors cursor-pointer shadow-xs"
              >
                Update Tier
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        isOpen={Boolean(revokeConfirmVisitor)}
        onClose={() => setRevokeConfirmVisitor(null)}
        title={revokeConfirmVisitor?.revoked ? "Reactivate Pass" : "Revoke Access Pass"}
        maxWidth="md"
      >
        {revokeConfirmVisitor && (
          <div className="space-y-4">
            <p className="text-xs text-slate-500 font-medium mt-1 leading-relaxed">
              {revokeConfirmVisitor.revoked
                ? `Are you sure you want to restore access for "${revokeConfirmVisitor.name}"? Their pass will become valid immediately.`
                : `Are you sure you want to revoke the pass for "${revokeConfirmVisitor.name}"? They will be barred from entry until reactivated.`}
            </p>
            <div className="flex items-center justify-end gap-2 pt-4 mt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setRevokeConfirmVisitor(null)}
                className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmRevoke}
                className={`px-4 py-2 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer shadow-xs ${
                  revokeConfirmVisitor.revoked
                    ? "bg-emerald-600 hover:bg-emerald-700"
                    : "bg-red-600 hover:bg-red-700"
                }`}
              >
                {revokeConfirmVisitor.revoked ? "Reactivate" : "Revoke"}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
