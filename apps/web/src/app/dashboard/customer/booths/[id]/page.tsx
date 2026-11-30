"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  MessageSquare,
  ExternalLink,
  X,
  Mail,
  Calendar,
  ChevronDown,
  ShoppingBag,
} from "lucide-react";
import { useApiResource } from "@/lib/useApiResource";
import { usePlatformResource } from "@/lib/usePlatformResource";
import { getStoredUser } from "@/lib/auth";
import type { PlatformItem } from "@/lib/api";
import {
  asArray,
  boothImage,
  customerApi,
  formatDateTime,
  productImage,
  recordText,
  type BoothRecord,
  type ProductRecord,
} from "../../customerApi";

interface BoothChatMessage {
  id: string;
  sender: string;
  text: string;
  time: string;
  isSelf: boolean;
}

export default function VirtualBoothPage() {
  const params = useParams<{ id: string }>();
  const boothId = typeof params.id === "string" ? params.id : "";
  const boothResource = useApiResource<BoothRecord>(boothId ? `/business/booth/${encodeURIComponent(boothId)}` : null, boothId, false);
  const chatResource = usePlatformResource<PlatformItem>("live_chat_message");
  const bookingResource = usePlatformResource<PlatformItem>("consultation_booking");
  const followResource = usePlatformResource<PlatformItem>("saved_article");

  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("products");
  const [scheduleExpanded, setScheduleExpanded] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [showLiveChat, setShowLiveChat] = useState(false);
  const [chatInput, setChatInput] = useState("");
  const [showConsultModal, setShowConsultModal] = useState(false);
  const [consultSlot, setConsultSlot] = useState("");
  const [consultNote, setConsultNote] = useState("");
  const [boothToast, setBoothToast] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const booth = boothResource.data;

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    let active = true;
    setProductsLoading(true);
    setProductsError(null);
    customerApi
      .products()
      .then((data) => {
        if (!active) return;
        const all = asArray<ProductRecord>(data);
        setProducts(all.filter((product) => product.boothId === boothId));
      })
      .catch((err: unknown) => {
        if (!active) return;
        setProductsError(err instanceof Error ? err.message : "Unable to load products");
      })
      .finally(() => {
        if (active) setProductsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [boothId]);

  const boothProducts = useMemo(() => {
    if (products.length > 0) return products;
    const nested = booth?.products;
    return Array.isArray(nested) ? (nested as ProductRecord[]) : [];
  }, [products, booth?.products]);

  const messages = useMemo<BoothChatMessage[]>(() => {
    const currentUser = getStoredUser()?.name || "";
    return (chatResource.data ?? [])
      .filter((item) => recordText(item, ["boothId", "sessionId"], "") === boothId)
      .map((item) => {
        const sender = recordText(item, ["user", "sender"], "Attendee");
        return {
          id: item.id,
          sender,
          text: recordText(item, ["message", "text"], ""),
          time: formatDateTime(recordText(item, ["time"], item.createdAt), "Just now"),
          isSelf: sender === currentUser || recordText(item, ["role"], "") === "customer",
        };
      });
  }, [chatResource.data, boothId]);

  const followRecord = (followResource.data ?? []).find(
    (item) => recordText(item, ["boothId", "articleId"], "") === boothId,
  );
  const isFollowing = Boolean(followRecord);

  const bookings = (bookingResource.data ?? []).filter(
    (item) => recordText(item, ["boothId"], "") === boothId,
  );

  const triggerToast = (msg: string) => {
    setBoothToast(msg);
    setTimeout(() => setBoothToast(null), 3000);
  };

  const handleSendBoothChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    setActionError(null);
    setIsSaving(true);
    try {
      const user = getStoredUser();
      await chatResource.create({
        boothId,
        sessionId: boothId,
        user: user?.name || "Attendee",
        role: "customer",
        message: chatInput.trim(),
        time: new Date().toISOString(),
      });
      setChatInput("");
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Unable to send message");
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleFollow = async () => {
    setActionError(null);
    try {
      if (followRecord) {
        await followResource.remove(followRecord.id);
        triggerToast(`Unfollowed ${booth?.name || "booth"}.`);
      } else {
        await followResource.create({
          boothId,
          articleId: boothId,
          title: booth?.name || "Exhibitor booth",
          href: `/dashboard/customer/booths/${boothId}`,
        });
        triggerToast(`Now following ${booth?.name || "booth"}.`);
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Unable to update follow status");
    }
  };

  const handleConfirmBooking = async () => {
    if (!consultSlot.trim()) return;
    setActionError(null);
    setIsSaving(true);
    try {
      const user = getStoredUser();
      const reference = `CNS-${Date.now()}`;
      await bookingResource.create({
        reference,
        boothId,
        boothName: booth?.name || "Exhibitor booth",
        customerName: user?.name || "",
        customerEmail: user?.email || "",
        slot: consultSlot,
        topic: consultNote.trim(),
        status: "pending",
        requestedAt: new Date().toISOString(),
      });
      setShowConsultModal(false);
      setConsultSlot("");
      setConsultNote("");
      triggerToast(`Consultation ${reference} requested. Track status in Live Schedule.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Unable to request consultation");
    } finally {
      setIsSaving(false);
    }
  };

  const contactEmail = recordText(booth || {}, ["publicEmail", "email"], "");
  const manager = recordText(booth || {}, ["contactName", "owner.name"], "");

  return (
    <div className="max-w-7xl mx-auto space-y-4 sm:space-y-5">
      <Link
        href="/dashboard/customer/booths"
        className="inline-flex items-center gap-1.5 text-slate-500 hover:text-orange-600 text-xs font-bold transition-colors"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Back to Expo Hall</span>
      </Link>

      {(boothResource.error || productsError || chatResource.error || bookingResource.error || followResource.error || actionError) && (
        <div className="rounded-xl border border-red-100 bg-white px-3.5 py-2.5 text-[11px] font-semibold text-red-600">
          {actionError ||
            boothResource.error ||
            productsError ||
            chatResource.error ||
            bookingResource.error ||
            followResource.error}
        </div>
      )}

      {boothResource.loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-[11px] text-slate-500">
          Loading booth...
        </div>
      ) : !booth ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs font-bold text-slate-700">
          Booth details unavailable
        </div>
      ) : (
        <>
          <div className="relative rounded-2xl overflow-hidden bg-slate-900 shadow-md">
            <div className="h-36 sm:h-48 relative">
              <img src={boothImage(booth)} alt={booth.name || "Booth"} className="w-full h-full object-cover opacity-55" />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/40 to-transparent" />
            </div>

            <div className="p-4 sm:p-5 -mt-12 relative z-10 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 sm:w-14 sm:h-14 bg-orange-600 rounded-xl shadow-md flex items-center justify-center border-2 border-white text-white font-extrabold text-sm sm:text-base shrink-0">
                  {(booth.name || "?").slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider">
                    <span className="text-orange-400">{booth.category || "Exhibitor"}</span>
                    {booth.location && (
                      <>
                        <span className="text-slate-500">•</span>
                        <span className="text-slate-400">{booth.location}</span>
                      </>
                    )}
                  </div>
                  <h1 className="text-sm sm:text-base lg:text-lg font-extrabold text-white uppercase tracking-tight truncate">
                    {booth.name || "Booth details unavailable"}
                  </h1>
                  <p className="text-[11px] text-slate-300 truncate">
                    {booth.tagline || booth.description || "Booth information will appear here once published."}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowLiveChat(true)}
                  className="bg-white text-slate-900 px-3 py-1.5 rounded-xl font-bold text-[11px] hover:bg-orange-50 transition-all inline-flex items-center gap-1.5 shadow-xs"
                >
                  <MessageSquare className="w-3.5 h-3.5 text-orange-600" />
                  <span>Live Chat</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleToggleFollow()}
                  className={`px-3.5 py-1.5 rounded-xl font-bold text-[11px] transition-all shadow-xs ${
                    isFollowing
                      ? "bg-emerald-600 text-white hover:bg-emerald-700"
                      : "bg-orange-600 text-white hover:bg-orange-700"
                  }`}
                >
                  {isFollowing ? "Following" : "Follow Booth"}
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
            <div className="lg:col-span-2 space-y-4">
              <div className="flex gap-5 sm:gap-7 border-b border-slate-200 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">
                {[
                  { id: "products", label: "Products & Offers" },
                  { id: "about", label: "About Exhibitor" },
                  { id: "services", label: "My Requests" },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`pb-2.5 text-xs font-bold uppercase tracking-wider transition-all relative whitespace-nowrap shrink-0 ${
                      activeTab === tab.id ? "text-orange-600" : "text-slate-400 hover:text-slate-900"
                    }`}
                  >
                    {tab.label}
                    {activeTab === tab.id && (
                      <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-orange-600 rounded-t-full" />
                    )}
                  </button>
                ))}
              </div>

              {activeTab === "products" && (
                <div className="space-y-3">
                  {productsLoading ? (
                    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 text-center text-[11px] text-slate-500">
                      Loading products...
                    </div>
                  ) : boothProducts.length === 0 ? (
                    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 text-center text-[11px] text-slate-500">
                      No products available
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
                      {boothProducts.map((product) => (
                        <div
                          key={product.id}
                          className="bg-white rounded-2xl p-3.5 sm:p-4 border border-slate-200/80 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between group"
                        >
                          <div>
                            <div className="h-36 rounded-xl bg-slate-100 relative mb-3 overflow-hidden">
                              <img
                                src={productImage(product)}
                                alt={product.name || "Product"}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                              />
                            </div>
                            <div className="flex justify-between items-start gap-2 mb-1">
                              <h4 className="font-bold text-xs sm:text-sm text-slate-900">
                                {product.name || "Product"}
                              </h4>
                              <span className="text-xs sm:text-sm font-extrabold text-orange-600 shrink-0">
                                £{Number(product.price || 0).toFixed(2)}
                              </span>
                            </div>
                            <p className="text-slate-500 text-[11px] leading-relaxed mb-3 line-clamp-2">
                              {product.description || "No description provided."}
                            </p>
                          </div>
                          <a
                            href={`/tickets?product=${product.id}`}
                            className="w-full bg-orange-600 text-white py-2 rounded-xl font-bold text-xs hover:bg-orange-700 transition-all flex items-center justify-center gap-1.5 shadow-xs"
                          >
                            <span>Request Product</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {activeTab === "about" && (
                <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/80 space-y-3">
                  <h3 className="text-xs sm:text-sm font-bold text-slate-900 uppercase tracking-tight">
                    Exhibitor Profile
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {booth.description || "No profile details available."}
                  </p>
                  {booth.website && (
                    <a
                      href={String(booth.website)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-orange-600"
                    >
                      Visit Website <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              )}

              {activeTab === "services" && (
                <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-2.5">
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span className="font-semibold text-slate-700">Consultation Requests</span>
                    <span className="inline-flex items-center gap-1 font-bold text-emerald-600 whitespace-nowrap shrink-0">
                      <ShoppingBag className="w-3 h-3" />
                      {bookings.length} saved
                    </span>
                  </div>
                  {bookings.length === 0 ? (
                    <p className="py-3 text-center text-[11px] text-slate-500">No consultation requests</p>
                  ) : (
                    bookings.map((booking) => (
                      <div key={booking.id} className="rounded-xl border border-slate-100 p-3 text-[11px]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-900">
                            {recordText(booking, ["slot"], "Slot TBC")}
                          </span>
                          <span className="font-bold uppercase text-orange-600 whitespace-nowrap shrink-0">
                            {recordText(booking, ["status"], "pending")}
                          </span>
                        </div>
                        <p className="text-slate-500 mt-0.5">
                          {recordText(booking, ["topic"], "No topic provided")}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            <div className="space-y-4">
              <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/80 shadow-2xs space-y-3">
                <h4 className="font-bold text-slate-900 text-xs sm:text-sm uppercase tracking-tight">
                  Booth Representative
                </h4>
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-orange-100 text-orange-700 font-extrabold text-xs flex items-center justify-center shrink-0">
                    {manager ? manager.slice(0, 2).toUpperCase() : "—"}
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-xs sm:text-sm text-slate-900 truncate">
                      {manager || "No representative available"}
                    </div>
                    {manager && (
                      <div className="text-[10px] text-orange-600 font-bold uppercase tracking-wider whitespace-nowrap shrink-0">
                        {recordText(booth, ["contactTitle"], "Booth Contact")}
                      </div>
                    )}
                  </div>
                </div>
                {contactEmail && (
                  <div className="space-y-1.5 pt-2 border-t border-slate-100 text-[11px] text-slate-600">
                    <div className="flex items-center gap-2">
                      <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{contactEmail}</span>
                    </div>
                  </div>
                )}
              </div>

              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
                <button
                  type="button"
                  onClick={() => setScheduleExpanded((prev) => !prev)}
                  className="w-full p-4 flex items-center justify-between gap-2 text-left hover:bg-slate-50/60 transition-colors"
                  aria-expanded={scheduleExpanded}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Calendar className="w-4 h-4 text-orange-600 shrink-0" />
                    <div>
                      <h4 className="font-bold text-xs sm:text-sm text-slate-900">
                        Book 1-on-1 Session
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        {bookings.length} request{bookings.length === 1 ? "" : "s"} submitted
                      </p>
                    </div>
                  </div>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200 ${
                      scheduleExpanded ? "rotate-180 text-orange-600" : ""
                    }`}
                  />
                </button>

                {scheduleExpanded && (
                  <div className="px-4 pb-4 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setShowConsultModal(true)}
                      className="w-full py-2 rounded-xl bg-slate-900 hover:bg-orange-600 text-white transition-all font-bold text-xs"
                    >
                      Book Consultation
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      )}

      {boothToast && (
        <div className="fixed top-6 right-4 sm:right-8 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-xl shadow-lg text-xs font-bold">
          {boothToast}
        </div>
      )}

      {showLiveChat && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md border border-slate-200 shadow-xl overflow-hidden flex flex-col max-h-[80vh]">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-900">
                  Live Chat • {booth?.name || "Booth"}
                </h3>
                <p className="text-[11px] text-slate-500 font-semibold">Messages synced with the expo feed</p>
              </div>
              <button
                type="button"
                onClick={() => setShowLiveChat(false)}
                className="w-7 h-7 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center"
                aria-label="Close chat"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-3 overflow-y-auto flex-1 bg-slate-50/50">
              {chatResource.loading ? (
                <p className="py-10 text-center text-[11px] text-slate-400">Loading messages...</p>
              ) : messages.length === 0 ? (
                <p className="py-10 text-center text-[11px] text-slate-400">No messages yet</p>
              ) : (
                messages.map((msg) => (
                  <div key={msg.id} className={`flex flex-col ${msg.isSelf ? "items-end" : "items-start"}`}>
                    <div
                      className={`px-3 py-2 rounded-xl text-xs max-w-[85%] ${
                        msg.isSelf ? "bg-orange-600 text-white" : "bg-white border border-slate-200 text-slate-800"
                      }`}
                    >
                      {msg.text}
                    </div>
                    <span className="text-[10px] text-slate-400 mt-0.5">
                      {msg.sender} • {msg.time}
                    </span>
                  </div>
                ))
              )}
            </div>
            <form onSubmit={handleSendBoothChat} className="p-3 border-t border-slate-100 flex gap-2">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Ask a question about products or pricing..."
                className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs outline-none focus:border-orange-500"
              />
              <button
                type="submit"
                disabled={isSaving}
                className="px-4 py-2 rounded-xl bg-orange-600 text-white text-xs font-bold hover:bg-orange-700 disabled:opacity-50"
              >
                Send
              </button>
            </form>
          </div>
        </div>
      )}

      {mounted &&
        showConsultModal &&
        createPortal(
          <div className="fixed inset-0 z-[100] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 pt-20 pb-24 lg:pt-24 lg:pb-8 lg:pl-68">
            <div className="bg-white rounded-2xl w-full max-w-md max-h-full flex flex-col border border-slate-200 shadow-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between shrink-0 bg-white">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-orange-600">
                    {booth?.name || "Booth"}
                  </p>
                  <h3 className="text-sm font-extrabold text-slate-900">Book 1-on-1 Consultation</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowConsultModal(false)}
                  aria-label="Close modal"
                  className="w-7 h-7 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-5 space-y-3.5 overflow-y-auto flex-1">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">Preferred Time Slot</label>
                  <input
                    type="datetime-local"
                    value={consultSlot}
                    onChange={(e) => setConsultSlot(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-medium outline-none focus:border-orange-500 bg-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">Topic / Notes</label>
                  <textarea
                    rows={3}
                    value={consultNote}
                    onChange={(e) => setConsultNote(e.target.value)}
                    placeholder="Tell us what you would like to discuss"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm outline-none focus:border-orange-500"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 px-5 py-3.5 border-t border-slate-100 shrink-0 bg-white">
                <button
                  type="button"
                  onClick={() => setShowConsultModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!consultSlot || isSaving}
                  onClick={() => void handleConfirmBooking()}
                  className="px-4 py-2 rounded-xl bg-orange-600 text-white text-xs font-bold hover:bg-orange-700 cursor-pointer disabled:opacity-50"
                >
                  {isSaving ? "Submitting..." : "Confirm Booking"}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
