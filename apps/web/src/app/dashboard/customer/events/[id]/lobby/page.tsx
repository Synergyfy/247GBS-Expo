"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Users,
  MessageSquare,
  Calendar,
  Share2,
  Store,
  HelpCircle,
  Trophy,
  Send,
  KeyRound,
  ShieldCheck,
  ExternalLink,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { eventApi, ordersApi, type ExpoApiEvent, type PlatformItem } from "@/lib/api";
import { getStoredUser } from "@/lib/auth";
import { useApiResource } from "@/lib/useApiResource";
import { usePlatformResource } from "@/lib/usePlatformResource";
import {
  asArray,
  customerApi,
  eventTimeRange,
  formatDateTime,
  recordText,
  type ProductRecord,
  type TicketRecord,
} from "../../../customerApi";

export default function EventLobbyPage() {
  const params = useParams<{ id: string }>();
  const id = typeof params.id === "string" ? params.id : "";
  const eventResource = useApiResource<ExpoApiEvent>(id ? `/event/${encodeURIComponent(id)}` : null, id, false);
  const chatResource = usePlatformResource<PlatformItem>("live_chat_message");
  const agendaResource = usePlatformResource<PlatformItem>("event_agenda");

  const [tickets, setTickets] = useState<TicketRecord[]>([]);
  const [ticketsLoading, setTicketsLoading] = useState(true);
  const [ticketsError, setTicketsError] = useState<string | null>(null);
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [passCode, setPassCode] = useState("");
  const [passError, setPassError] = useState("");
  const [verifiedCode, setVerifiedCode] = useState("");
  const [message, setMessage] = useState("");
  const [activeTab, setActiveTab] = useState("chat");
  const [actionError, setActionError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [shareToast, setShareToast] = useState<string | null>(null);
  const chatInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    setTicketsLoading(true);
    setTicketsError(null);
    Promise.all([ordersApi.myTickets(), eventApi.myTickets().catch(() => [])])
      .then(([orderTickets, eventTickets]) => {
        if (!active) return;
        const merged = [
          ...asArray<TicketRecord>(orderTickets),
          ...asArray<TicketRecord>(eventTickets),
        ];
        setTickets(
          merged.filter((ticket) => !id || ticket.eventId === id || !ticket.eventId),
        );
      })
      .catch((err: unknown) => {
        if (!active) return;
        setTicketsError(err instanceof Error ? err.message : "Unable to verify tickets");
      })
      .finally(() => {
        if (active) setTicketsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  useEffect(() => {
    let active = true;
    customerApi
      .products()
      .then((data) => {
        if (!active) return;
        setProducts(asArray<ProductRecord>(data).slice(0, 3));
      })
      .catch(() => {
        if (active) setProducts([]);
      });
    return () => {
      active = false;
    };
  }, []);

  const messages = useMemo(
    () =>
      (chatResource.data ?? [])
        .filter((item) => recordText(item, ["eventId", "sessionId"], "") === id)
        .map((item) => ({
          id: item.id,
          user: recordText(item, ["user"], "Attendee"),
          role: recordText(item, ["role"], "customer"),
          message: recordText(item, ["message"], ""),
          time: formatDateTime(recordText(item, ["time"], item.createdAt), "Just now"),
        })),
    [chatResource.data, id],
  );

  const agenda = useMemo(
    () =>
      (agendaResource.data ?? [])
        .filter((item) => recordText(item, ["eventId"], "") === id)
        .map((item) => ({
          id: item.id,
          time: recordText(item, ["time"], "Time TBC"),
          title: recordText(item, ["title"], "Scheduled Session"),
          speaker: recordText(item, ["speaker"], ""),
          type: recordText(item, ["type"], "Scheduled"),
        })),
    [agendaResource.data, id],
  );

  const attendees = useMemo(
    () => Array.from(new Set(messages.map((item) => item.user))),
    [messages],
  );

  const event = eventResource.data;

  const handleValidatePass = (e: React.FormEvent) => {
    e.preventDefault();
    const code = passCode.trim().toUpperCase();
    if (code.length < 4) {
      setPassError("Enter a valid access code from your ticket wallet.");
      return;
    }
    if (ticketsLoading) {
      setPassError("Tickets are still loading. Please wait.");
      return;
    }
    if (ticketsError) {
      setPassError(ticketsError);
      return;
    }
    const matched = tickets.find((ticket) => {
      const ticketCode = recordText(ticket, ["code", "qrCode"], ticket.id).toUpperCase();
      return ticket.id.toUpperCase() === code || ticketCode === code;
    });
    if (!matched) {
      setPassError("No matching pass found in your ticket wallet.");
      return;
    }
    setPassError("");
    setVerifiedCode(code);
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;
    setActionError(null);
    setIsSending(true);
    try {
      const user = getStoredUser();
      await chatResource.create({
        eventId: id,
        sessionId: id,
        user: user?.name || "Attendee",
        role: "customer",
        message: message.trim(),
        time: new Date().toISOString(),
      });
      setMessage("");
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Unable to send message");
    } finally {
      setIsSending(false);
    }
  };

  const handleShareEvent = () => {
    if (typeof window !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href).catch(() => {});
    }
    setShareToast("Event lobby link copied to clipboard.");
    setTimeout(() => setShareToast(null), 3000);
  };

  const quickDesks = [
    { label: "Exhibition Hall", href: "/dashboard/customer/booths", icon: Store, iconColor: "text-blue-600" },
    { label: "Live Schedule", href: "/dashboard/customer/schedule", icon: Calendar, iconColor: "text-purple-600" },
    { label: "MCOM Rewards", href: "/dashboard/customer/rewards", icon: Trophy, iconColor: "text-orange-600" },
    { label: "My Pass Wallet", href: "/dashboard/customer/tickets", icon: HelpCircle, iconColor: "text-emerald-600" },
  ];

  return (
    <div className="max-w-7xl mx-auto space-y-4 sm:space-y-5">
      {shareToast && (
        <div className="fixed top-6 right-4 sm:right-8 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-xl shadow-lg text-xs font-bold flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{shareToast}</span>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div>
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider mb-0.5">
            <span className="text-slate-500">Event Lobby</span>
            {event?.organizer && (
              <>
                <span className="text-slate-300">•</span>
                <span className="text-orange-600">{event.organizer}</span>
              </>
            )}
          </div>
          <h1 className="text-sm sm:text-base lg:text-lg font-extrabold text-slate-900 tracking-tight uppercase">
            {event?.name || "Event Lobby"}
          </h1>
        </div>

        <div className="flex items-center gap-2">
          {verifiedCode && (
            <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider flex items-center gap-1 whitespace-nowrap shrink-0">
              <ShieldCheck className="w-3.5 h-3.5" /> Verified ({verifiedCode})
            </span>
          )}
          <button
            type="button"
            onClick={handleShareEvent}
            className="p-2 bg-white border border-slate-200/80 rounded-xl hover:bg-slate-50 transition-colors shadow-2xs text-slate-600 cursor-pointer"
            aria-label="Share event"
            title="Copy event link"
          >
            <Share2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {(eventResource.error || ticketsError || chatResource.error || agendaResource.error || actionError) && (
        <div className="rounded-xl border border-red-100 bg-white px-3.5 py-2.5 text-[11px] font-semibold text-red-600">
          {actionError || eventResource.error || ticketsError || chatResource.error || agendaResource.error}
        </div>
      )}

      {eventResource.loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-[11px] text-slate-500">
          Loading event lobby...
        </div>
      ) : !event ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs font-bold text-slate-700">
          Event not found
        </div>
      ) : !verifiedCode ? (
        <div className="min-h-[60vh] flex items-center justify-center py-6">
          <div className="w-full max-w-md bg-white rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-xl p-5 sm:p-8 space-y-5">
            <div className="text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-orange-50 text-orange-600 border border-orange-100 flex items-center justify-center mx-auto">
                <KeyRound className="w-6 h-6" />
              </div>
              <h2 className="text-base sm:text-xl font-extrabold text-slate-900 leading-snug">
                Validate Your Access Pass to Enter
              </h2>
              <p className="text-xs text-slate-500 leading-relaxed">
                Enter the access code from your ticket wallet to join this event.
              </p>
            </div>

            <p className="text-center text-[11px] text-slate-500">
              {tickets.length === 0
                ? "No tickets found for your account. Purchase a pass to enter."
                : `${tickets.length} ticket${tickets.length === 1 ? "" : "s"} found in your wallet.`}
            </p>

            <form onSubmit={handleValidatePass} className="space-y-3">
              <div className="space-y-1">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                  Access Pass Code
                </label>
                <input
                  type="text"
                  value={passCode}
                  onChange={(e) => {
                    setPassCode(e.target.value);
                    if (passError) setPassError("");
                  }}
                  placeholder="Enter pass code"
                  className="w-full px-3.5 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono font-bold text-slate-900 focus:outline-none focus:border-orange-500 focus:bg-white uppercase"
                />
                {passError && <p className="text-[11px] font-semibold text-red-600">{passError}</p>}
              </div>

              <button
                type="submit"
                className="w-full py-3 bg-orange-600 hover:bg-orange-700 text-white rounded-xl font-bold text-xs sm:text-sm transition-colors shadow-md flex items-center justify-center gap-2 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Validate &amp; Enter</span>
              </button>
            </form>

            <div className="flex items-center justify-center gap-4 text-xs font-bold">
              <Link href="/dashboard/customer/tickets" className="text-orange-600 hover:underline">
                My Tickets
              </Link>
              <Link href="/dashboard/customer/events" className="text-slate-500 hover:text-orange-600">
                ← Return to Events
              </Link>
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className="flex lg:grid lg:grid-cols-4 gap-2.5 sm:gap-4 overflow-x-auto no-scrollbar snap-x snap-mandatory -mx-4 px-4 sm:mx-0 sm:px-0 pb-1">
            {quickDesks.map((item) => {
              const IconComponent = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="w-[42%] min-w-[144px] sm:w-[190px] lg:w-auto shrink-0 snap-start p-3 sm:p-4 bg-white border border-slate-200/80 rounded-2xl shadow-2xs hover:shadow-md transition-all text-left group"
                >
                  <div className="flex items-center justify-between gap-1.5 mb-1">
                    <IconComponent className={`w-3.5 h-3.5 ${item.iconColor} shrink-0`} />
                  </div>
                  <h3 className="font-bold text-slate-900 text-xs sm:text-sm group-hover:text-orange-600 transition-colors truncate">
                    {item.label}
                  </h3>
                </Link>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6">
            <div className="lg:col-span-8 space-y-4">
              <div className="relative aspect-video rounded-2xl overflow-hidden bg-slate-900 shadow-md border border-slate-200/80 flex items-center justify-center">
                <Image src="/main_stage_banner.png" alt="" fill className="object-cover opacity-20" />
                <div className="relative z-10 text-center text-white px-4">
                  <p className="text-xs sm:text-sm font-bold uppercase tracking-tight">
                    {event.videoUrl ? "Stream available" : "No live stream available"}
                  </p>
                  <p className="text-slate-300 text-[11px] mt-0.5">
                    {event.videoUrl ? "Open the event details to watch." : "Session streams will appear here when available."}
                  </p>
                </div>
              </div>

              <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-xs sm:text-sm font-bold text-slate-900">{event.name}</h2>
                  <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                    {eventTimeRange(event)} • {event.location || "Venue TBC"}
                  </p>
                </div>
                <Link
                  href="/dashboard/customer/booths"
                  className="px-3.5 py-2 bg-slate-900 text-white rounded-xl text-[11px] font-bold hover:bg-orange-600 transition-colors shrink-0 w-fit"
                >
                  Visit Booths
                </Link>
              </div>

              <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-2xs space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <ExternalLink className="w-4 h-4 text-orange-600" />
                    <h3 className="text-xs sm:text-sm font-bold text-slate-900 uppercase tracking-tight">
                      Featured Session Products
                    </h3>
                  </div>
                  <span className="text-[10px] font-bold text-orange-600 uppercase tracking-wider whitespace-nowrap shrink-0">
                    From Expo Catalog
                  </span>
                </div>

                {products.length === 0 ? (
                  <p className="py-4 text-center text-[11px] text-slate-500">No featured products</p>
                ) : (
                  <div className="flex sm:grid sm:grid-cols-3 gap-3 overflow-x-auto no-scrollbar snap-x snap-mandatory -mx-4 px-4 sm:mx-0 sm:px-0 pb-1">
                    {products.map((product) => (
                      <div
                        key={product.id}
                        className="w-[68%] min-w-[200px] sm:w-auto shrink-0 snap-start border border-slate-100 rounded-xl p-2.5 flex flex-col justify-between gap-2 bg-white"
                      >
                        <div className="flex items-center gap-2.5">
                          <div className="w-12 h-12 rounded-lg overflow-hidden relative shrink-0 bg-slate-200">
                            <img
                              src={product.image || "/ideal.png"}
                              alt={product.name || "Product"}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="text-[10px] font-bold text-slate-400 truncate">Expo Catalog</p>
                            <h4 className="text-xs font-bold text-slate-900 truncate">{product.name}</h4>
                            <p className="text-xs font-extrabold text-orange-600">
                              £{Number(product.price || 0).toFixed(2)}
                            </p>
                          </div>
                        </div>
                        <Link
                          href={`/dashboard/customer/booths/${product.boothId || ""}`}
                          className="w-full py-1.5 bg-orange-600 hover:bg-orange-700 text-white rounded-lg font-bold text-[11px] flex items-center justify-center gap-1 transition-colors"
                        >
                          <span>View Booth</span>
                          <ExternalLink className="w-3 h-3" />
                        </Link>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-4 space-y-4">
              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs flex flex-col h-[380px] sm:h-[460px] overflow-hidden">
                <div className="flex p-1.5 bg-slate-50 border-b border-slate-100">
                  {[
                    { id: "chat", icon: <MessageSquare className="w-3.5 h-3.5" />, label: "Live Chat" },
                    { id: "participants", icon: <Users className="w-3.5 h-3.5" />, label: "Audience" },
                    { id: "schedule", icon: <Calendar className="w-3.5 h-3.5" />, label: "Agenda" },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-[11px] font-bold transition-all ${
                        activeTab === tab.id
                          ? "bg-white text-orange-600 shadow-2xs"
                          : "text-slate-400 hover:text-slate-600"
                      }`}
                    >
                      {tab.icon}
                      <span>{tab.label}</span>
                    </button>
                  ))}
                </div>

                <div className="flex-1 overflow-y-auto p-3.5 space-y-3 custom-scrollbar">
                  {activeTab === "chat" &&
                    (chatResource.loading ? (
                      <p className="py-10 text-center text-[11px] text-slate-400">Loading messages...</p>
                    ) : messages.length === 0 ? (
                      <p className="py-10 text-center text-[11px] text-slate-400">No messages yet</p>
                    ) : (
                      messages.map((msg) => (
                        <div key={msg.id} className="space-y-0.5 border-b border-slate-50 pb-2.5 last:border-0">
                          <div className="flex items-center justify-between text-[10px]">
                            <button
                              type="button"
                              onClick={() => {
                                setMessage((prev) => `@${msg.user} ${prev.replace(/^@[^ ]+\s*/, "")}`);
                                chatInputRef.current?.focus();
                              }}
                              className="font-bold text-slate-900 hover:text-orange-600 transition-colors cursor-pointer inline-flex items-center gap-1"
                              title={`Mention ${msg.user}`}
                            >
                              <span>{msg.user}</span>
                              {msg.role === "business" && (
                                <span className="px-1.5 py-0.5 rounded bg-orange-100 text-orange-700 text-[9px] font-black uppercase whitespace-nowrap shrink-0">
                                  Host
                                </span>
                              )}
                            </button>
                            <span className="text-slate-400">{msg.time}</span>
                          </div>
                          <p className="text-[11px] text-slate-600 leading-relaxed">{msg.message}</p>
                        </div>
                      ))
                    ))}

                  {activeTab === "participants" &&
                    (attendees.length === 0 ? (
                      <p className="py-10 text-center text-[11px] text-slate-400">No audience activity yet</p>
                    ) : (
                      <div className="divide-y divide-slate-100">
                        {attendees.map((name) => (
                          <div key={name} className="py-2.5 flex items-center gap-2">
                            <div className="w-7 h-7 rounded-full bg-orange-100 text-orange-700 font-bold text-[10px] flex items-center justify-center shrink-0">
                              {name.slice(0, 2).toUpperCase()}
                            </div>
                            <span className="text-xs font-bold text-slate-900 truncate">{name}</span>
                          </div>
                        ))}
                      </div>
                    ))}

                  {activeTab === "schedule" &&
                    (agendaResource.loading ? (
                      <p className="py-10 text-center text-[11px] text-slate-400">Loading agenda...</p>
                    ) : agenda.length === 0 ? (
                      <p className="py-10 text-center text-[11px] text-slate-400">No agenda items</p>
                    ) : (
                      <div className="divide-y divide-slate-100">
                        {agenda.map((item) => (
                          <div key={item.id} className="py-2.5 flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <h4 className="text-xs font-bold text-slate-900 truncate">{item.title}</h4>
                              <span className="text-[10px] font-medium text-slate-400">
                                {item.time}
                                {item.speaker ? ` • ${item.speaker}` : ""}
                              </span>
                            </div>
                            <span className="text-[10px] font-bold uppercase tracking-wider whitespace-nowrap shrink-0 text-orange-600">
                              {item.type}
                            </span>
                          </div>
                        ))}
                      </div>
                    ))}
                </div>

                {activeTab === "chat" && (
                  <div className="p-3 bg-white border-t border-slate-100">
                    <form onSubmit={handleSendMessage} className="relative">
                      <input
                        ref={chatInputRef}
                        type="text"
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        placeholder="Ask speaker or chat with attendees..."
                        className="w-full pl-3.5 pr-10 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-orange-500 text-xs"
                      />
                      <button
                        type="submit"
                        disabled={isSending}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 w-7 h-7 bg-orange-600 text-white rounded-lg flex items-center justify-center hover:bg-orange-700 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Send className="w-3.5 h-3.5" />
                      </button>
                    </form>
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
