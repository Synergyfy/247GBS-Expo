"use client";

import { useMemo, useState } from "react";
import {
  Search,
  Filter,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  User,
  Store,
  MoreVertical,
  Gavel,
  X
} from "lucide-react";
import Modal from "@/app/component/Modal";
import { type PlatformItem } from "@/lib/api";
import { usePlatformResource } from "@/lib/usePlatformResource";

interface Ticket {
  id: string;
  user: string;
  business: string;
  reason: string;
  status: string;
  priority: "High" | "Medium" | "Low";
  time: string;
  replies: string[];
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

function mapTicket(record: PlatformItem): Ticket {
  const source = record as Record<string, unknown>;
  const priority = readText(source, ["priority"], "Medium");
  const replies = Array.isArray(source.replies)
    ? source.replies.filter((entry): entry is string => typeof entry === "string")
    : [];
  return {
    id: record.id,
    user: readText(source, ["user", "email", "customer"], "—"),
    business: readText(source, ["business", "businessName", "exhibitor"], "—"),
    reason: readText(source, ["reason", "subject", "title"], record.key ?? "Support request"),
    status: readText(source, ["ticketStatus", "status"], record.status),
    priority: priority === "High" || priority === "Low" ? priority : "Medium",
    time: readText(source, ["time", "submittedAt", "createdAt"], "—"),
    replies,
  };
}

export default function SupportCenterPage() {
  const ticketResource = usePlatformResource<PlatformItem>("support_ticket");

  const [activeTab, setActiveTab] = useState("open");
  const [searchTerm, setSearchTerm] = useState("");
  const [priorityFilter, setPriorityFilter] = useState<"All" | "High" | "Medium" | "Low">("All");
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [replyText, setReplyText] = useState("");
  const [resolveTarget, setResolveTarget] = useState<Ticket | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const tickets = useMemo(
    () => (ticketResource.data ?? []).map(mapTicket),
    [ticketResource.data],
  );

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  const cyclePriority = () => {
    const order: Array<"All" | "High" | "Medium" | "Low"> = ["All", "High", "Medium", "Low"];
    setPriorityFilter((prev) => order[(order.indexOf(prev) + 1) % order.length]);
  };

  const filtered = tickets.filter((ticket) => {
    const matchesSearch =
      ticket.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      ticket.user.toLowerCase().includes(searchTerm.toLowerCase()) ||
      ticket.business.toLowerCase().includes(searchTerm.toLowerCase()) ||
      ticket.reason.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesPriority = priorityFilter === "All" || ticket.priority === priorityFilter;
    const matchesTab =
      activeTab === "closed"
        ? ticket.status === "Resolved"
        : activeTab === "arbitration"
          ? ticket.status === "Escalated"
          : ticket.status !== "Resolved";
    return matchesSearch && matchesPriority && matchesTab;
  });

  const updateTicket = async (ticket: Ticket, patch: Record<string, unknown>, message: string) => {
    const record = ticketResource.data?.find((item) => item.id === ticket.id);
    if (!record) return;
    try {
      await ticketResource.update(ticket.id, { ...recordData(record), ...patch });
      setOpenMenuId(null);
      showToast(message);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Ticket update failed");
    }
  };

  const handleEscalate = (ticket: Ticket) =>
    void updateTicket(
      ticket,
      { status: "Escalated", priority: "High", ticketStatus: "Escalated" },
      `Ticket ${ticket.id} escalated to Arbitration.`,
    );

  const handleResolve = (ticket: Ticket) =>
    void updateTicket(
      ticket,
      { status: "Resolved", ticketStatus: "Resolved" },
      `Ticket ${ticket.id} marked as Resolved.`,
    );

  const handleReply = (ticket: Ticket) => {
    const body = replyText.trim();
    if (!body) return;
    const replies = Array.isArray(ticketResource.data?.find((item) => item.id === ticket.id)?.replies)
      ? (ticketResource.data?.find((item) => item.id === ticket.id)?.replies as string[])
      : [];
    void updateTicket(
      ticket,
      { replies: [...replies, body], repliedAt: new Date().toISOString() },
      `Reply sent on ${ticket.id}.`,
    );
    setReplyText("");
    setSelectedTicket(null);
  };

  return (
    <div className="space-y-5 sm:space-y-6 max-w-7xl mx-auto">
      <div>
        <h1 className="text-sm sm:text-base lg:text-lg font-extrabold text-slate-900 tracking-tight uppercase">
          Platform Support &amp; Helpdesk
        </h1>
        <p className="text-[11px] sm:text-xs text-slate-500 font-medium">
          Resolve attendee inquiries, exhibitor technical requests, and CHS live chat escalations.
        </p>
      </div>

      <div className="flex gap-5 sm:gap-8 border-b border-slate-200 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">
        {[
          {
            id: "open",
            label: "Active Tickets",
            count: tickets.filter((ticket) => ticket.status !== "Resolved").length,
            icon: <AlertCircle className="w-4 h-4" />,
          },
          {
            id: "arbitration",
            label: "Escalated",
            count: tickets.filter((ticket) => ticket.status === "Escalated").length,
            icon: <Gavel className="w-4 h-4" />,
          },
          {
            id: "closed",
            label: "Resolved",
            count: tickets.filter((ticket) => ticket.status === "Resolved").length,
            icon: <CheckCircle2 className="w-4 h-4" />,
          },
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
            <span className="text-[10px] font-black opacity-75">({tab.count})</span>
            {activeTab === tab.id && (
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-orange-600 rounded-t-full" />
            )}
          </button>
        ))}
      </div>

      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 sm:max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by Ticket ID, User, or Business..."
            className="w-full pl-9 pr-8 py-2.5 bg-white border border-slate-200/80 rounded-xl focus:outline-none focus:border-orange-500 text-xs sm:text-sm font-medium shadow-2xs"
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
        <button
          type="button"
          onClick={cyclePriority}
          className={`px-4 py-2.5 border rounded-xl inline-flex items-center justify-center gap-1.5 text-xs font-bold shadow-2xs w-fit cursor-pointer transition-colors ${
            priorityFilter !== "All"
              ? "bg-orange-50 border-orange-300 text-orange-700"
              : "bg-white border-slate-200/80 text-slate-700 hover:bg-slate-50"
          }`}
        >
          <Filter className="w-3.5 h-3.5 text-orange-600" />
          <span>Priority: {priorityFilter}</span>
        </button>
      </div>

      {ticketResource.error && (
        <p className="text-xs font-bold text-red-600">{ticketResource.error}</p>
      )}

      <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden divide-y divide-slate-100">
        {filtered.map((ticket) => (
          <div
            key={ticket.id}
            className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 hover:bg-slate-50/60 transition-colors"
          >
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex items-center justify-between sm:justify-start gap-2 text-[11px] font-bold">
                <div className="flex items-center gap-1.5">
                  <span className="font-black text-slate-400 uppercase tracking-wider">
                    {ticket.id}
                  </span>
                  <span className="text-slate-300">•</span>
                  <span className="text-slate-400">{ticket.time}</span>
                </div>
                <span
                  className={`font-black uppercase tracking-wider whitespace-nowrap shrink-0 ${
                    ticket.priority === "High"
                      ? "text-red-600"
                      : ticket.priority === "Medium"
                        ? "text-amber-600"
                        : "text-blue-600"
                  }`}
                >
                  {ticket.priority} Priority
                </span>
              </div>

              <h3 className="text-sm sm:text-base font-extrabold text-slate-900 leading-snug">
                {ticket.reason}
              </h3>

              <div className="flex flex-wrap items-center gap-3.5 text-xs text-slate-600 font-medium pt-0.5">
                <span className="flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-orange-600" /> {ticket.user}
                </span>
                <span className="flex items-center gap-1.5">
                  <Store className="w-3.5 h-3.5 text-orange-600" /> {ticket.business}
                </span>
                <span className="text-[10px] font-black uppercase text-slate-400 whitespace-nowrap shrink-0">
                  {ticket.status}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2.5 lg:pt-0 border-t border-slate-100 lg:border-0 shrink-0 relative">
              <button
                type="button"
                onClick={() => {
                  setSelectedTicket(ticket);
                  setReplyText("");
                }}
                className="px-4 py-2 bg-slate-900 text-white rounded-xl font-bold text-xs hover:bg-orange-600 transition-all inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span>Open Ticket</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setOpenMenuId((prev) => (prev === ticket.id ? null : ticket.id))}
                className="p-2 border border-slate-200/80 text-slate-400 rounded-xl hover:bg-slate-50 cursor-pointer"
                aria-label="Ticket options"
              >
                <MoreVertical className="w-4 h-4" />
              </button>
              {openMenuId === ticket.id && (
                <div className="absolute right-0 top-12 z-30 w-44 bg-white rounded-xl border border-slate-200 shadow-lg py-1 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => handleEscalate(ticket)}
                    className="w-full text-left px-3.5 py-2 text-amber-700 hover:bg-amber-50 cursor-pointer"
                  >
                    Escalate Ticket
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setResolveTarget(ticket);
                      setOpenMenuId(null);
                    }}
                    className="w-full text-left px-3.5 py-2 text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                  >
                    Mark Resolved
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}
        {filtered.length === 0 && (
          <div className="py-12 text-center px-4">
            <AlertCircle className="w-7 h-7 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-bold text-slate-900">No tickets found</p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Support requests will appear here once submitted.
            </p>
          </div>
        )}
      </div>

      {toastMsg && (
        <div className="fixed top-6 right-4 sm:right-8 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-xl shadow-lg text-xs font-bold">
          {toastMsg}
        </div>
      )}

      <Modal
        isOpen={Boolean(selectedTicket)}
        onClose={() => setSelectedTicket(null)}
        title={selectedTicket ? `${selectedTicket.id} • ${selectedTicket.priority} Priority` : "Ticket"}
      >
        {selectedTicket && (
          <div className="space-y-3">
            <p className="text-[11px] text-slate-500">
              {selectedTicket.user} ({selectedTicket.business}) • Submitted {selectedTicket.time}
            </p>
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-xs text-slate-700">
              <p className="font-bold text-slate-900 mb-1">{selectedTicket.reason}</p>
              <p>Status: {selectedTicket.status}</p>
            </div>
            {selectedTicket.replies.length > 0 && (
              <div className="space-y-1.5">
                {selectedTicket.replies.map((reply, index) => (
                  <p
                    key={`${selectedTicket.id}-reply-${index}`}
                    className="p-2.5 rounded-xl border border-slate-100 text-xs text-slate-600"
                  >
                    {reply}
                  </p>
                ))}
              </div>
            )}
            <textarea
              rows={3}
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder="Type your response to the user or exhibitor..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs outline-none focus:border-orange-500"
            />
            <div className="flex justify-between items-center gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  const target = selectedTicket;
                  setSelectedTicket(null);
                  setResolveTarget(target);
                }}
                className="px-3 py-2 rounded-xl border border-emerald-200 text-emerald-700 text-xs font-bold hover:bg-emerald-50 cursor-pointer"
              >
                Resolve Ticket
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedTicket(null)}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => handleReply(selectedTicket)}
                  className="px-4 py-2 rounded-xl bg-orange-600 text-white text-xs font-bold hover:bg-orange-700 cursor-pointer"
                >
                  Send Reply
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        isOpen={Boolean(resolveTarget)}
        onClose={() => setResolveTarget(null)}
        title="Resolve Support Ticket"
        maxWidth="md"
      >
        {resolveTarget && (
          <div className="space-y-4">
            <p className="text-xs text-slate-600 leading-relaxed">
              Mark ticket <strong className="text-slate-900">{resolveTarget.id}</strong> (
              {resolveTarget.reason}) as resolved and notify {resolveTarget.user}?
            </p>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setResolveTarget(null)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!resolveTarget) return;
                  void handleResolve(resolveTarget);
                  setResolveTarget(null);
                }}
                className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 cursor-pointer"
              >
                Resolve
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
