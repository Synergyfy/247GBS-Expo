"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Calendar, MapPin, Search, Star, ArrowRight, Check, X, Bookmark } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import Modal from "@/app/component/Modal";
import { eventApi, type ExpoApiEvent, type PlatformItem } from "@/lib/api";
import { usePlatformResource } from "@/lib/usePlatformResource";
import {
  asArray,
  eventTimeRange,
  formatCurrency,
  isEventLive,
  recordText,
} from "../customerApi";

export default function DiscoverEventsPage() {
  const [events, setEvents] = useState<ExpoApiEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<ExpoApiEvent | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("overview");
  const [actionError, setActionError] = useState<string | null>(null);

  const savedResource = usePlatformResource<PlatformItem>("saved_article");
  const reviewsResource = usePlatformResource<PlatformItem>("customer_ticket");
  const agendaResource = usePlatformResource<PlatformItem>("event_agenda");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    eventApi
      .list()
      .then((data) => {
        if (!active) return;
        setEvents(asArray<ExpoApiEvent>(data));
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Unable to load events");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      return;
    }
    let active = true;
    setDetailLoading(true);
    setDetailError(null);
    eventApi
      .get(selectedId)
      .then((data) => {
        if (active) setDetail(data);
      })
      .catch((err: unknown) => {
        if (active) setDetailError(err instanceof Error ? err.message : "Unable to load event");
      })
      .finally(() => {
        if (active) setDetailLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedId]);

  const categories = useMemo(() => {
    const values = events.map((event) => event.type || event.category || "General");
    return ["All", ...Array.from(new Set(values))];
  }, [events]);

  const savedIds = useMemo(
    () =>
      new Set(
        (savedResource.data ?? []).map((item) => recordText(item, ["eventId", "articleId"], "")),
      ),
    [savedResource.data],
  );

  const filteredEvents = events.filter((event) => {
    const title = event.name || "";
    const matchesSearch = [title, event.organizer, event.category, event.type]
      .join(" ")
      .toLowerCase()
      .includes(searchTerm.toLowerCase());
    const matchesCat =
      categoryFilter === "All" || event.type === categoryFilter || event.category === categoryFilter;
    return matchesSearch && matchesCat;
  });

  const reviews = (reviewsResource.data ?? []).filter(
    (item) => recordText(item, ["eventId"], "") === selectedId,
  );

  const agenda = (agendaResource.data ?? []).filter(
    (item) => recordText(item, ["eventId"], "") === selectedId,
  );

  const toggleSaved = async (event: ExpoApiEvent) => {
    setActionError(null);
    try {
      const existing = (savedResource.data ?? []).find(
        (item) => recordText(item, ["eventId", "articleId"], "") === event.id,
      );
      if (existing) {
        await savedResource.remove(existing.id);
      } else {
        await savedResource.create({
          eventId: event.id,
          articleId: event.id,
          title: event.name,
          href: `/dashboard/customer/events/${event.id}/lobby`,
        });
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Unable to update saved events");
    }
  };

  const selected = detail || events.find((event) => event.id === selectedId) || null;

  return (
    <div className="max-w-7xl mx-auto space-y-4 sm:space-y-5">
      <div>
        <h1 className="text-sm sm:text-base lg:text-lg font-extrabold text-slate-900 tracking-tight uppercase">
          Discover Events
        </h1>
        <p className="text-[11px] sm:text-xs text-slate-500 font-medium">
          Explore live exhibitions, seasonal summits, and interactive trade fairs.
        </p>
      </div>

      {(error || actionError || savedResource.error || reviewsResource.error || agendaResource.error) && (
        <div className="rounded-xl border border-red-100 bg-white px-3.5 py-2.5 text-[11px] font-semibold text-red-600">
          {actionError ||
            error ||
            savedResource.error ||
            reviewsResource.error ||
            agendaResource.error}
        </div>
      )}

      <div className="flex flex-col md:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-3.5 h-3.5" />
          <input
            type="text"
            placeholder="Search events, organizers, or topics..."
            className="w-full pl-8 pr-7 py-2 rounded-xl bg-white border border-slate-200/80 focus:outline-none focus:border-orange-500 shadow-2xs text-xs font-medium"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 pb-0.5">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3.5 py-1.5 rounded-xl font-bold text-[11px] shrink-0 transition-all ${
                categoryFilter === cat
                  ? "bg-orange-600 text-white shadow-xs"
                  : "bg-white border border-slate-200/80 text-slate-600 hover:bg-slate-50"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-8 text-center text-[11px] text-slate-500">
          Loading events...
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-5">
          {filteredEvents.map((event) => {
            const live = isEventLive(event);
            const image = event.fullImage || "/hero.webp";
            return (
              <div
                key={event.id}
                className="group bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-2xs hover:shadow-md transition-all flex flex-col"
              >
                <div className="h-36 sm:h-44 relative overflow-hidden bg-slate-200">
                  <Image src={image} alt={event.name} fill className="object-cover" />
                  {(event.rating || event.reviews) && (
                    <div className="absolute bottom-2.5 right-2.5 bg-slate-950/75 backdrop-blur-xs text-white px-2 py-0.5 rounded-lg text-[10px] font-bold flex items-center gap-1">
                      <Star className="w-3 h-3 text-amber-400 fill-amber-400" />{" "}
                      {event.rating ?? "—"} ({event.reviews ?? 0})
                    </div>
                  )}
                </div>

                <div className="p-3.5 sm:p-4 flex-1 flex flex-col justify-between space-y-3">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider mb-1">
                      <div className="flex items-center gap-1.5 min-w-0 truncate">
                        <span className="text-orange-600 truncate">{event.organizer}</span>
                        <span className="text-slate-300">•</span>
                        <span className="text-slate-500 shrink-0">{event.type || event.category}</span>
                      </div>
                      {live ? (
                        <span className="text-red-600 font-extrabold shrink-0 flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-red-600 animate-pulse" />
                          LIVE
                        </span>
                      ) : (
                        <span className="text-slate-400 shrink-0">{event.status || "Scheduled"}</span>
                      )}
                    </div>

                    <h3 className="text-xs sm:text-sm font-bold text-slate-900 leading-snug group-hover:text-orange-600 transition-colors">
                      {event.name}
                    </h3>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 font-medium mt-1.5">
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-slate-400" /> {eventTimeRange(event)}
                      </span>
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-slate-400" /> {event.location || "Venue TBC"}
                      </span>
                    </div>

                    <p className="text-slate-500 mt-2 line-clamp-2 text-[11px] leading-relaxed">
                      {event.description || "No description provided."}
                    </p>
                  </div>

                  <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                    <div>
                      <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider block">
                        Access
                      </span>
                      <span className="text-xs sm:text-sm font-extrabold text-slate-900">
                        {formatCurrency(event.price)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void toggleSaved(event)}
                        className={`p-1.5 rounded-xl border transition-colors ${
                          savedIds.has(event.id)
                            ? "border-orange-200 bg-orange-50 text-orange-600"
                            : "border-slate-200 text-slate-400 hover:text-orange-600"
                        }`}
                        aria-label={savedIds.has(event.id) ? "Remove saved event" : "Save event"}
                        title={savedIds.has(event.id) ? "Remove saved event" : "Save event"}
                      >
                        <Bookmark className="w-3.5 h-3.5" />
                      </button>
                      {live && (
                        <Link
                          href={`/dashboard/customer/events/${event.id}/lobby`}
                          className="px-3 py-1.5 bg-orange-600 text-white rounded-xl font-bold text-[11px] hover:bg-orange-700 transition-all"
                        >
                          Enter Live
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedId(event.id);
                          setActiveTab("overview");
                        }}
                        className="px-3 py-1.5 bg-slate-900 text-white rounded-xl font-bold text-[11px] hover:bg-orange-600 transition-all flex items-center gap-1"
                      >
                        <span>Details</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
          {filteredEvents.length === 0 && (
            <div className="md:col-span-2 lg:col-span-3 rounded-2xl border border-slate-200/80 bg-white p-5 text-center">
              <p className="text-xs sm:text-sm font-bold text-slate-700">No events found</p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Events will appear here once they are published.
              </p>
            </div>
          )}
        </div>
      )}

      <Modal
        isOpen={!!selectedId}
        onClose={() => setSelectedId(null)}
        title={selected?.name || "Event Details"}
      >
        {detailLoading && (
          <p className="py-6 text-center text-[11px] text-slate-500">Loading event...</p>
        )}
        {detailError && (
          <p className="py-6 text-center text-[11px] font-semibold text-red-600">{detailError}</p>
        )}
        {selected && !detailLoading && !detailError && (
          <div className="space-y-4">
            <div className="relative rounded-xl overflow-hidden bg-slate-900 aspect-video border border-slate-200/80 flex items-center justify-center">
              <Image src={selected.fullImage || "/hero.webp"} alt="" fill className="object-cover opacity-20" />
              <div className="relative z-10 text-center text-white px-4">
                <p className="text-xs sm:text-sm font-bold uppercase tracking-tight">
                  {selected.videoUrl ? "Video available" : "No trailer available"}
                </p>
                <p className="text-slate-300 text-[11px] mt-0.5">
                  {selected.videoUrl ? "Open the event lobby to watch." : "Event trailers will appear here when available."}
                </p>
              </div>
            </div>

            <div className="flex gap-4 border-b border-slate-200">
              {["overview", "schedule", "reviews"].map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  className={`pb-2 font-bold text-xs capitalize border-b-2 transition-colors ${
                    activeTab === tab
                      ? "border-orange-600 text-orange-600"
                      : "border-transparent text-slate-400 hover:text-slate-800"
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            {activeTab === "overview" && (
              <div className="space-y-3 text-xs">
                <p className="text-slate-600 leading-relaxed text-[11px] sm:text-xs">
                  {selected.description || "No description provided."}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  <div className="p-3 rounded-xl border border-slate-100">
                    <h5 className="font-bold text-slate-900 text-xs mb-1.5">Included Benefits</h5>
                    <ul className="space-y-1">
                      {(selected.benefits || []).map((benefit, i) => (
                        <li key={i} className="text-[11px] text-slate-600 flex items-center gap-1.5">
                          <Check className="w-3 h-3 text-emerald-600 shrink-0" /> {benefit}
                        </li>
                      ))}
                      {(selected.benefits || []).length === 0 && (
                        <li className="text-[11px] text-slate-500">No benefits listed</li>
                      )}
                    </ul>
                  </div>
                  <div className="p-3 rounded-xl border border-slate-100 space-y-1 text-[11px]">
                    <h5 className="font-bold text-slate-900 text-xs mb-1.5">Event Details</h5>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Organizer:</span>
                      <span className="font-bold text-slate-900 text-right">{selected.organizer}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Hall:</span>
                      <span className="font-bold text-slate-900 text-right">{selected.location || "TBC"}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">When:</span>
                      <span className="font-bold text-slate-900 text-right">{eventTimeRange(selected)}</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === "schedule" && (
              <div className="rounded-xl border border-slate-200/80 bg-white p-4 text-center">
                {agenda.length === 0 ? (
                  <p className="text-[11px] text-slate-500">No schedule available</p>
                ) : (
                  <div className="space-y-2 text-left">
                    {agenda.map((item) => (
                      <div key={item.id} className="flex items-center justify-between gap-2 py-1.5 border-b border-slate-100 last:border-0">
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 truncate">
                            {recordText(item, ["title"], "Scheduled session")}
                          </p>
                          <p className="text-[10px] text-slate-500">
                            {recordText(item, ["time"], "Time TBC")}
                          </p>
                        </div>
                        <span className="text-[10px] font-bold uppercase text-orange-600 whitespace-nowrap shrink-0">
                          {recordText(item, ["type"], "Agenda")}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === "reviews" && (
              <div className="rounded-xl border border-slate-200/80 bg-white p-4 text-center">
                {reviews.length === 0 ? (
                  <p className="text-[11px] text-slate-500">No reviews yet</p>
                ) : (
                  <div className="space-y-2 text-left">
                    {reviews.map((item) => (
                      <div key={item.id} className="py-1.5 border-b border-slate-100 last:border-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold text-slate-900">
                            {recordText(item, ["user"], "Attendee")}
                          </span>
                          <span className="text-[11px] font-bold text-amber-500 whitespace-nowrap shrink-0">
                            {recordText(item, ["rating"], "—")} / 5
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {recordText(item, ["review"], "No comment provided")}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center justify-between pt-3 border-t border-slate-100">
              <div>
                <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">
                  Entry Price
                </p>
                <p className="text-sm font-extrabold text-slate-900">{formatCurrency(selected.price)}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void toggleSaved(selected)}
                  className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-1 ${
                    savedIds.has(selected.id)
                      ? "border-orange-200 bg-orange-50 text-orange-600"
                      : "border-slate-200 text-slate-600 hover:border-orange-500 hover:text-orange-600"
                  }`}
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  <span>{savedIds.has(selected.id) ? "Saved" : "Save"}</span>
                </button>
                <Link
                  href={`/dashboard/customer/events/${selected.id}/lobby`}
                  className="px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-xl font-bold text-xs transition-all flex items-center gap-1.5 shadow-sm"
                >
                  <span>Event Lobby</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
