"use client";

import { CalendarDays, ArrowRight, Sparkles } from "lucide-react";
import Link from "next/link";
import { formatEventDate } from "@/data/events";
import type { ExpoApiEvent } from "@/lib/api";
import { useApiResource } from "@/lib/useApiResource";

export default function SeasonalEvents() {
  const { data, error, loading } = useApiResource<ExpoApiEvent[]>("/event", undefined, false);
  const events = (data || [])
    .filter(event => event.status === "PUBLISHED" || event.status === "ACTIVE")
    .slice(0, 4)
    .map(event => ({
      id: event.id,
      title: event.name,
      dates: formatEventDate(event.startDate, event.endDate),
      status: event.status === "ACTIVE" ? "Live" : "Upcoming",
    }));

  return (
    <section id="whats-on" className="py-6 sm:py-16 md:py-20 bg-slate-50/60 text-slate-900 relative overflow-hidden border-t border-slate-100">
      <div className="container mx-auto px-4 md:px-6 relative z-10">
        <div className="mb-3 sm:mb-8">
          <div className="flex items-center justify-between gap-2 mb-1">
            <div className="inline-flex items-center gap-1.5 text-orange-600 font-extrabold tracking-wider uppercase text-[10px] sm:text-xs">
              <Sparkles className="w-3.5 h-3.5" /> Seasonal Highlights
            </div>

            <Link
              href="/tickets"
              className="inline-flex items-center gap-1 px-3 py-1 sm:px-4 sm:py-2 bg-white border border-slate-200 hover:border-orange-600 rounded-full font-bold text-[10px] sm:text-xs text-slate-800 transition-all shadow-sm active:scale-95 shrink-0"
            >
              <span>Full Schedule</span>
              <ArrowRight className="w-3 h-3 text-orange-600" />
            </Link>
          </div>

          <h3 className="text-base sm:text-2xl md:text-3xl font-extrabold text-slate-900 tracking-tight leading-snug">
            Mark Your Calendar: <span className="text-orange-600">Featured Events</span>
          </h3>
          <p className="text-[11px] sm:text-xs md:text-sm text-slate-500 mt-0.5 max-w-xl">
            While 247GBS runs 24/7, these seasonal expos bring high-intent traffic, live demos, and exclusive brand launches.
          </p>
        </div>

        {loading && (
          <p className="text-xs font-bold text-slate-500">Loading events...</p>
        )}
        {error && (
          <p className="text-xs font-bold text-red-600">Unable to load events: {error}</p>
        )}
        {!loading && !error && events.length === 0 && (
          <p className="text-xs font-bold text-slate-500">No featured events are scheduled yet.</p>
        )}

        {!loading && !error && events.length > 0 && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-6">
            {events.map((event) => (
              <Link
                key={event.id}
                href={`/tickets?season=${event.id}`}
                className="bg-white rounded-xl sm:rounded-2xl p-3 sm:p-5 border border-slate-200/80 hover:border-orange-600 transition-all duration-300 group hover:-translate-y-1 hover:shadow-md shadow-sm flex flex-col justify-between"
              >
                <div>
                  <div className="inline-block px-2 py-0.5 rounded-full text-[9px] sm:text-xs font-bold mb-2 bg-orange-100 text-orange-700 whitespace-nowrap shrink-0">
                    {event.status}
                  </div>
                  <h4 className="text-xs sm:text-base font-bold mb-1 group-hover:text-orange-600 transition-colors leading-snug line-clamp-2">
                    {event.title}
                  </h4>
                  <div className="flex items-center gap-1 text-slate-500 text-[10px] sm:text-xs mb-3">
                    <CalendarDays className="w-3 h-3 text-slate-400 shrink-0" />
                    <span className="truncate">{event.dates}</span>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 flex justify-between items-center">
                  <span className="text-[9px] sm:text-xs font-bold text-slate-400 uppercase tracking-wider whitespace-nowrap shrink-0">
                    View Event
                  </span>
                  <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-slate-100 flex items-center justify-center group-hover:bg-orange-600 transition-colors shrink-0">
                    <ArrowRight className="w-3 h-3 text-slate-600 group-hover:text-white" />
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
