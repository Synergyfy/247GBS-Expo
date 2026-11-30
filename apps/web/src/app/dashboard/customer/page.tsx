"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Calendar, QrCode, Ticket, Wallet } from "lucide-react";
import Modal from "@/app/component/Modal";
import { eventApi, ordersApi, type ExpoApiEvent, type PlatformItem } from "@/lib/api";
import { useApiResource } from "@/lib/useApiResource";
import { usePlatformResource } from "@/lib/usePlatformResource";
import {
  asArray,
  boothImage,
  eventTimeRange,
  formatCurrency,
  formatDateTime,
  isEventLive,
  recordNumber,
  recordText,
  type BoothRecord,
  type TicketRecord,
} from "./customerApi";

interface TicketView {
  id: string;
  eventId: string;
  eventName: string;
  type: string;
  code: string;
  date: string;
  location: string;
}

interface UpNextItem {
  id: string;
  title: string;
  detail: string;
  time: string;
  sortValue: number;
  href: string;
}

export default function CustomerDashboard() {
  const [showPassport, setShowPassport] = useState(false);
  const [events, setEvents] = useState<ExpoApiEvent[]>([]);
  const [tickets, setTickets] = useState<TicketView[]>([]);
  const [eventsLoading, setEventsLoading] = useState(true);
  const [ticketsLoading, setTicketsLoading] = useState(true);
  const [eventsError, setEventsError] = useState<string | null>(null);
  const [ticketsError, setTicketsError] = useState<string | null>(null);

  const boothsResource = useApiResource<BoothRecord[] | { booths: BoothRecord[] }>(
    "/business/booths",
    undefined,
    false,
  );
  const ordersResource = useApiResource<PlatformItem[]>("/orders/my");
  const rewardsResource = usePlatformResource<PlatformItem>("customer_reward");
  const scheduleResource = usePlatformResource<PlatformItem>("schedule_item");

  useEffect(() => {
    let active = true;
    setEventsLoading(true);
    setEventsError(null);
    eventApi
      .list()
      .then((data) => {
        if (active) setEvents(asArray<ExpoApiEvent>(data));
      })
      .catch((err: unknown) => {
        if (active) setEventsError(err instanceof Error ? err.message : "Unable to load events");
      })
      .finally(() => {
        if (active) setEventsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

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
        const deduped = Array.from(new Map(merged.map((item) => [item.id, item])).values());
        setTickets(
          deduped
            .filter((ticket) => {
              const used = ticket.scanned === true || recordText(ticket, ["status"], "").toLowerCase() === "used";
              return !used;
            })
            .map((ticket) => {
              const eventId = recordText(ticket, ["eventId"], "");
              const event = ticket.event || events.find((item) => item.id === eventId) || null;
              const source = event as Record<string, unknown> | null;
              return {
                id: ticket.id,
                eventId,
                eventName: recordText(source, ["name", "title"], "Event"),
                type: recordText(ticket.tier || {}, ["name", "type"], "Event Pass"),
                code: recordText(ticket, ["code", "qrCode"], ticket.id).toUpperCase(),
                date: event ? eventTimeRange(event as ExpoApiEvent) : formatDateTime(ticket.createdAt, "Date TBC"),
                location: recordText(source, ["location"], "Venue TBC"),
              } satisfies TicketView;
            }),
        );
      })
      .catch((err: unknown) => {
        if (active) setTicketsError(err instanceof Error ? err.message : "Unable to load passes");
      })
      .finally(() => {
        if (active) setTicketsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [events]);

  const liveEvent = events.find((event) => isEventLive(event)) || null;
  const nextEvent = useMemo(() => {
    const now = Date.now();
    return events
      .filter((event) => !isEventLive(event) && new Date(event.startDate).getTime() >= now)
      .sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime())[0] || null;
  }, [events]);
  const heroEvent = liveEvent || nextEvent;

  const primaryTicket = tickets[0] || null;
  const rewards = rewardsResource.data ?? [];
  const orders = ordersResource.data ?? [];
  const pointsBalance = rewards.reduce((sum, item) => sum + recordNumber(item, ["points"], 0), 0);
  const orderSpend = orders.reduce((sum, item) => {
    const raw = item.totalAmount ?? item.amount ?? 0;
    return sum + (typeof raw === "number" ? raw : Number(raw) || 0);
  }, 0);
  const latestActivity =
    rewards.find((item) => recordText(item, ["recordType"], "") !== "catalog") ||
    orders.find(() => true) ||
    null;
  const activityLabel = latestActivity
    ? recordText(latestActivity, ["description", "title", "eventName"], "Latest wallet activity")
    : "No recent activity";

  const booths = asArray<BoothRecord>(boothsResource.data).slice(0, 3);

  const upNext = useMemo<UpNextItem[]>(() => {
    const now = Date.now();
    const scheduleItems = (scheduleResource.data ?? [])
      .map((item) => {
        const rawDate = recordText(item, ["startAt", "startTime", "date", "time"], item.createdAt);
        const sortValue = new Date(rawDate).getTime();
        return {
          id: item.id,
          title: recordText(item, ["title", "name"], "Scheduled session"),
          detail: recordText(item, ["speaker", "organizer", "location"], "Expo schedule"),
          time: formatDateTime(rawDate, "Time TBC"),
          sortValue: Number.isFinite(sortValue) ? sortValue : Number.MAX_SAFE_INTEGER,
          href: recordText(item, ["href"], "/dashboard/customer/schedule"),
        } satisfies UpNextItem;
      })
      .filter((item) => item.sortValue >= now);
    const eventItems = events
      .filter((event) => !isEventLive(event) && new Date(event.startDate).getTime() >= now)
      .map((event) => ({
        id: event.id,
        title: event.name,
        detail: event.organizer || event.location || "Expo event",
        time: eventTimeRange(event),
        sortValue: new Date(event.startDate).getTime(),
        href: `/dashboard/customer/events/${event.id}/lobby`,
      }));
    return [...scheduleItems, ...eventItems]
      .sort((a, b) => a.sortValue - b.sortValue)
      .slice(0, 2);
  }, [events, scheduleResource.data]);

  const loadError =
    eventsError ||
    ticketsError ||
    boothsResource.error ||
    ordersResource.error ||
    rewardsResource.error ||
    scheduleResource.error;

  return (
    <div className="max-w-7xl mx-auto space-y-5 sm:space-y-6">
      <div className="relative rounded-2xl overflow-hidden bg-slate-900 text-white p-4 sm:p-6 shadow-md">
        <div className="absolute inset-0 opacity-20">
          <Image
            src={heroEvent?.fullImage || "/main_stage_banner.png"}
            alt="Main Stage"
            fill
            className="object-cover"
          />
        </div>
        <div className="relative z-10 max-w-xl space-y-2">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider">
            <span className="text-slate-300">
              {liveEvent ? "Live Stage" : nextEvent ? "Next Stage" : "Live Stage"}
            </span>
            <span className="text-slate-500">•</span>
            <span className={liveEvent ? "text-red-300" : "text-orange-300"}>
              {liveEvent ? "On air now" : nextEvent ? nextEvent.type || nextEvent.category : "Main Stage"}
            </span>
          </div>
          <h1 className="text-sm sm:text-base lg:text-lg font-extrabold tracking-tight uppercase leading-snug">
            {eventsLoading
              ? "Loading sessions..."
              : liveEvent
                ? liveEvent.name
                : nextEvent
                  ? nextEvent.name
                  : "No live session right now"}
          </h1>
          <p className="text-slate-300 text-[11px] sm:text-xs leading-relaxed">
            {liveEvent
              ? eventTimeRange(liveEvent)
              : nextEvent
                ? `Next: ${eventTimeRange(nextEvent)}`
                : "Live sessions and keynote streams will appear here when published."}
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Link
              href="/dashboard/customer/events"
              className="bg-orange-600 text-white px-3.5 py-2 rounded-xl font-bold text-[11px] hover:bg-orange-700 transition-colors inline-flex items-center gap-1.5 shadow-sm"
            >
              Browse Events
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            {heroEvent ? (
              <Link
                href={`/dashboard/customer/events/${heroEvent.id}/lobby`}
                className="bg-white/10 backdrop-blur-xs text-white border border-white/15 px-3.5 py-2 rounded-xl font-bold text-[11px] hover:bg-white/20 transition-colors"
              >
                Enter Lobby
              </Link>
            ) : (
              <Link
                href="/dashboard/customer/schedule"
                className="bg-white/10 backdrop-blur-xs text-white border border-white/15 px-3.5 py-2 rounded-xl font-bold text-[11px] hover:bg-white/20 transition-colors"
              >
                View Schedule
              </Link>
            )}
          </div>
        </div>
      </div>

      {loadError && (
        <div className="rounded-xl border border-red-100 bg-white px-3.5 py-2.5 text-[11px] font-semibold text-red-600">
          {loadError}
        </div>
      )}

      <div className="flex flex-col lg:grid lg:grid-cols-3 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => setShowPassport(true)}
          className="w-full text-left bg-slate-900 rounded-2xl p-4 text-white relative overflow-hidden shadow-sm flex flex-col justify-between hover:shadow-md transition-all cursor-pointer"
        >
          <div>
            <div className="flex justify-between items-center mb-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-orange-400">
                Digital Passport
              </span>
              <Ticket className="w-4 h-4 text-orange-500 shrink-0" />
            </div>
            <h3 className="text-sm sm:text-base font-extrabold line-clamp-1">
              {ticketsLoading ? "Loading passes..." : primaryTicket ? primaryTicket.eventName : "No active pass"}
            </h3>
            <p className="text-slate-400 text-[11px] mt-0.5 line-clamp-1">
              {primaryTicket ? `${primaryTicket.type} • ${primaryTicket.code}` : "Pass details appear once issued."}
            </p>
          </div>
          <div className="w-full mt-3.5 bg-white text-slate-900 py-2 rounded-xl font-bold text-[11px] hover:bg-orange-600 hover:text-white transition-all flex items-center justify-center gap-1.5">
            <QrCode className="w-3.5 h-3.5" />
            <span>View Passport</span>
          </div>
        </button>

        <div className="w-full bg-gradient-to-br from-orange-600 to-orange-700 rounded-2xl p-4 text-white relative overflow-hidden shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="font-bold text-[10px] uppercase tracking-wider text-orange-100">
                Pass &amp; MCOM Wallet
              </span>
              <Wallet className="w-4 h-4 text-orange-100 shrink-0" />
            </div>
            <div className="text-base sm:text-xl font-extrabold leading-tight">
              {formatCurrency(orderSpend)}
            </div>
            <div className="text-orange-100 text-[10px] font-medium mt-0.5 line-clamp-1">
              {pointsBalance > 0
                ? `${pointsBalance.toLocaleString()} pts • ${activityLabel}`
                : activityLabel}
            </div>
          </div>
          <div className="flex gap-2 mt-3.5">
            <Link
              href="/dashboard/customer/rewards"
              className="flex-1 bg-white/15 hover:bg-white/25 py-2 rounded-xl font-bold text-[11px] text-center transition-colors"
            >
              History
            </Link>
            <Link
              href="/dashboard/customer/tickets"
              className="flex-1 bg-white text-orange-600 py-2 rounded-xl font-bold text-[11px] text-center shadow-xs"
            >
              My Passes
            </Link>
          </div>
        </div>

        <div className="w-full bg-white rounded-2xl p-4 border border-slate-200/80 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-center mb-2.5">
              <div className="flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-orange-600" />
                <h3 className="font-bold text-xs sm:text-sm text-slate-900 uppercase tracking-tight">
                  Up Next
                </h3>
              </div>
              <Link
                href="/dashboard/customer/schedule"
                className="text-[11px] font-bold text-orange-600 hover:underline"
              >
                Full Agenda
              </Link>
            </div>
            {eventsLoading || scheduleResource.loading ? (
              <p className="py-6 text-center text-[11px] text-slate-500">Loading schedule...</p>
            ) : upNext.length === 0 ? (
              <p className="py-6 text-center text-[11px] text-slate-500">No upcoming sessions</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {upNext.map((item) => (
                  <Link
                    key={item.id}
                    href={item.href}
                    className="block py-2.5 first:pt-0 last:pb-0 hover:text-orange-600 transition-colors"
                  >
                    <p className="text-[10px] font-bold uppercase tracking-wider text-orange-600">
                      {item.time}
                    </p>
                    <p className="text-xs font-bold text-slate-900 truncate">{item.title}</p>
                    <p className="text-[11px] text-slate-500 truncate">{item.detail}</p>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <section className="space-y-3">
        <div className="flex justify-between items-center">
          <div>
            <h2 className="text-xs sm:text-sm font-bold text-slate-900 uppercase tracking-tight">
              Featured Exhibitor Booths
            </h2>
            <p className="text-[11px] text-slate-500 font-medium">
              Verified exhibitors with live demos &amp; MCOM Mall products
            </p>
          </div>
          <Link
            href="/dashboard/customer/booths"
            className="text-orange-600 text-[11px] font-bold hover:underline inline-flex items-center gap-1 shrink-0"
          >
            <span>View All</span>
            <ArrowRight className="w-3 h-3" />
          </Link>
        </div>

        {boothsResource.loading ? (
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 text-center text-[11px] text-slate-500">
            Loading booths...
          </div>
        ) : booths.length === 0 ? (
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 text-center text-[11px] text-slate-500">
            No featured booths available
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {booths.map((booth) => (
              <Link
                key={booth.id}
                href={`/dashboard/customer/booths/${booth.id}`}
                className="group bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-2xs hover:shadow-md transition-all"
              >
                <div className="h-24 relative bg-slate-200 overflow-hidden">
                  <Image
                    src={boothImage(booth)}
                    alt={booth.name || "Exhibitor booth"}
                    fill
                    className="object-cover group-hover:scale-105 transition-transform"
                  />
                </div>
                <div className="p-3.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-orange-600">
                    {booth.category || "Exhibitor"}
                  </p>
                  <h3 className="text-xs font-bold text-slate-900 truncate mt-0.5">
                    {booth.name || "Unnamed booth"}
                  </h3>
                  <p className="text-[11px] text-slate-500 truncate mt-0.5">
                    {booth.tagline || booth.location || "View booth details"}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      <Modal
        isOpen={showPassport}
        onClose={() => setShowPassport(false)}
        title="My Digital Passport"
      >
        {ticketsLoading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 text-center text-xs text-slate-500">
            Loading passes...
          </div>
        ) : primaryTicket ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 text-center space-y-2">
            <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
              <Ticket className="w-4 h-4" />
            </div>
            <h3 className="text-xs sm:text-sm font-bold text-slate-900">{primaryTicket.eventName}</h3>
            <p className="text-[11px] text-slate-500">{primaryTicket.type}</p>
            <div className="bg-slate-900 text-white rounded-xl p-4 mt-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                Access Code
              </p>
              <p className="font-mono text-sm font-extrabold tracking-widest text-orange-400 mt-1">
                {primaryTicket.code}
              </p>
            </div>
            <p className="text-[11px] text-slate-500">{primaryTicket.date}</p>
            <p className="text-[11px] text-slate-500">{primaryTicket.location}</p>
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 text-center space-y-2">
            <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
              <Ticket className="w-4 h-4" />
            </div>
            <h3 className="text-xs sm:text-sm font-bold text-slate-900">No active pass</h3>
            <p className="text-[11px] text-slate-500">
              Pass details and entry codes will appear here once a pass is issued.
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}
