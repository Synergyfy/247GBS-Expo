"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bell,
  CalendarCheck,
  Download,
  ExternalLink,
  Search,
  Video,
  X,
} from "lucide-react";
import Modal from "@/app/component/Modal";
import { eventApi, type ExpoApiEvent, type PlatformItem } from "@/lib/api";
import { getStoredUser } from "@/lib/auth";
import { usePlatformResource } from "@/lib/usePlatformResource";
import {
  asArray,
  formatDate,
  formatDateTime,
  isEventLive,
  recordData,
  recordText,
} from "../customerApi";

type SessionStatus = "Live" | "Completed" | "Upcoming";
type ConsultationStatus = "pending" | "confirmed" | "declined";

interface Session {
  id: string;
  saveKey: string;
  eventId: string;
  time: string;
  duration: string;
  title: string;
  speaker: string;
  role: string;
  track: string;
  type: string;
  status: SessionStatus;
  href: string;
}

interface Consultation {
  id: string;
  boothName: string;
  status: ConsultationStatus;
  slot: string;
  topic: string;
  responseNote: string;
  meetingLink: string;
  date: string;
}

interface Reminders {
  email15Min: boolean;
  pushLive: boolean;
  smsUrgent: boolean;
}

const DEFAULT_REMINDERS: Reminders = {
  email15Min: true,
  pushLive: true,
  smsUrgent: false,
};

export default function SchedulePage() {
  const [events, setEvents] = useState<ExpoApiEvent[]>([]);
  const [eventsLoading, setEventsLoading] = useState(true);
  const [eventsError, setEventsError] = useState<string | null>(null);
  const [consultationsResource, setConsultationsResource] = useState<PlatformItem[]>([]);
  const [activeTab, setActiveTab] = useState("All");
  const [searchTerm, setSearchTerm] = useState("");
  const [showRemindersModal, setShowRemindersModal] = useState(false);
  const [reminders, setReminders] = useState<Reminders>(DEFAULT_REMINDERS);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isSavingReminders, setIsSavingReminders] = useState(false);

  const consultationResource = usePlatformResource<PlatformItem>("consultation_booking");
  const agendaResource = usePlatformResource<PlatformItem>("event_agenda");
  const scheduleResource = usePlatformResource<PlatformItem>("schedule_item");
  const profileResource = usePlatformResource<PlatformItem>("user_profile");

  useEffect(() => {
    let active = true;
    eventApi
      .list()
      .then((data) => {
        if (active) setEvents(asArray<ExpoApiEvent>(data));
      })
      .catch((err: unknown) => {
        if (active) setEventsError(err instanceof Error ? err.message : "Unable to load sessions");
      })
      .finally(() => {
        if (active) setEventsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!consultationResource.data) return;
    setConsultationsResource(consultationResource.data);
  }, [consultationResource.data]);

  useEffect(() => {
    const preferences = profileResource.data?.[0]?.preferences;
    if (!preferences || typeof preferences !== "object") return;
    const source = preferences as Record<string, unknown>;
    setReminders({
      email15Min: source.email15Min === true,
      pushLive: source.pushLive === true,
      smsUrgent: source.smsUrgent === true,
    });
  }, [profileResource.data]);

  const showToast = (message: string) => {
    setToastMsg(message);
    setTimeout(() => setToastMsg(null), 3000);
  };

  const consultations = useMemo<Consultation[]>(
    () =>
      consultationsResource.map((item) => {
        const rawStatus = recordText(item, ["status"], "pending").toLowerCase();
        const status: ConsultationStatus =
          rawStatus === "confirmed" || rawStatus === "declined" ? rawStatus : "pending";
        return {
          id: item.id,
          boothName: recordText(item, ["boothName", "booth"], "Exhibitor booth"),
          status,
          slot: recordText(item, ["slot"], "Slot TBC"),
          topic: recordText(item, ["topic"], "Consultation request"),
          responseNote: recordText(item, ["responseNote"], ""),
          meetingLink: recordText(item, ["meetingLink"], ""),
          date: formatDate(item.createdAt),
        } satisfies Consultation;
      }),
    [consultationsResource],
  );

  const savedByKey = useMemo(() => {
    const map = new Map<string, PlatformItem>();
    for (const item of scheduleResource.data ?? []) {
      const key = recordText(item, ["eventId", "agendaId", "saveKey"], item.id);
      map.set(key, item);
    }
    return map;
  }, [scheduleResource.data]);

  const sessions = useMemo<Session[]>(() => {
    const now = Date.now();
    const eventSessions = events.map((event) => {
      const start = new Date(event.startDate).getTime();
      const end = new Date(event.endDate).getTime();
      const status: SessionStatus = isEventLive(event)
        ? "Live"
        : Number.isFinite(end) && end < now
          ? "Completed"
          : "Upcoming";
      return {
        id: `event-${event.id}`,
        saveKey: event.id,
        eventId: event.id,
        time: formatDateTime(event.startDate, "Time TBC"),
        duration: "",
        title: event.name,
        speaker: event.organizer,
        role: event.category,
        track: event.location || "Main Stage",
        type: event.type || event.category || "Event",
        status,
        href: `/dashboard/customer/events/${event.id}/lobby`,
      } satisfies Session;
    });

    const agendaSessions = (agendaResource.data ?? []).map((item) => {
      const startRaw = recordText(item, ["startAt", "startTime", "date", "time"], item.createdAt);
      const start = new Date(startRaw).getTime();
      const rawStatus = recordText(item, ["status"], "").toLowerCase();
      const status: SessionStatus =
        rawStatus === "live"
          ? "Live"
          : rawStatus === "completed"
            ? "Completed"
            : Number.isFinite(start) && start < now
              ? "Completed"
              : "Upcoming";
      const eventId = recordText(item, ["eventId"], "");
      return {
        id: `agenda-${item.id}`,
        saveKey: recordText(item, ["agendaId", "saveKey"], item.id),
        eventId,
        time: formatDateTime(startRaw, "Time TBC"),
        duration: recordText(item, ["duration"], ""),
        title: recordText(item, ["title", "name"], "Scheduled session"),
        speaker: recordText(item, ["speaker", "presenter"], "Expo speaker"),
        role: recordText(item, ["role"], "Session"),
        track: recordText(item, ["track", "hall", "location"], "Main Stage"),
        type: recordText(item, ["type"], "Session"),
        status,
        href: recordText(
          item,
          ["href"],
          eventId ? `/dashboard/customer/events/${eventId}/lobby` : "/dashboard/customer/schedule",
        ),
      } satisfies Session;
    });

    return [...eventSessions, ...agendaSessions].sort((a, b) => {
      const first = new Date(a.time).getTime();
      const second = new Date(b.time).getTime();
      if (Number.isFinite(first) && Number.isFinite(second)) return first - second;
      return a.title.localeCompare(b.title);
    });
  }, [events, agendaResource.data]);

  const filteredEvents = sessions.filter((session) => {
    const matchesTab =
      activeTab === "All" ||
      session.type === activeTab ||
      session.track === activeTab ||
      session.type.toLowerCase().includes(activeTab.toLowerCase());
    const query = searchTerm.toLowerCase();
    const matchesSearch = [session.title, session.speaker, session.track, session.type]
      .join(" ")
      .toLowerCase()
      .includes(query);
    return matchesTab && matchesSearch;
  });

  const handleToggleSaveSlot = async (session: Session) => {
    setActionError(null);
    try {
      const existing = savedByKey.get(session.saveKey);
      if (existing) {
        await scheduleResource.remove(existing.id);
        showToast(`Removed "${session.title}" from saved plan.`);
        return;
      }
      await scheduleResource.create({
        recordType: "customer_schedule_item",
        eventId: session.eventId || undefined,
        agendaId: session.id.startsWith("agenda-") ? session.saveKey : undefined,
        saveKey: session.saveKey,
        title: session.title,
        speaker: session.speaker,
        track: session.track,
        type: session.type,
        time: session.time,
        href: session.href,
        savedAt: new Date().toISOString(),
      });
      showToast(`Saved "${session.title}" to your agenda!`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Unable to update saved agenda");
    }
  };

  const handleDownloadAgenda = () => {
    const lines = [
      "247GBS DIGITAL EXPO — LIVE EVENT SCHEDULE",
      "=========================================",
      "",
      ...filteredEvents.map(
        (event) =>
          `[${event.time}${event.duration ? ` • ${event.duration}` : ""}] ${event.title} (${event.type}) — ${event.speaker} [${event.status}]`,
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "247GBS-Expo-Agenda.txt";
    anchor.click();
    URL.revokeObjectURL(url);
    showToast("Agenda downloaded!");
  };

  const handleSaveReminders = async () => {
    setIsSavingReminders(true);
    setActionError(null);
    try {
      const existing = profileResource.data?.[0];
      const stored = getStoredUser();
      const currentPreferences =
        existing?.preferences && typeof existing.preferences === "object"
          ? (existing.preferences as Record<string, unknown>)
          : {};
      const payload: Record<string, unknown> = {
        ...(existing ? recordData(existing) : {}),
        recordType: "customer_profile",
        fullName: recordText(existing || {}, ["fullName"], stored?.name || ""),
        email: recordText(existing || {}, ["email"], stored?.email || ""),
        preferences: { ...currentPreferences, ...reminders },
      };
      if (existing) {
        await profileResource.update(existing.id, payload);
      } else {
        await profileResource.create(payload);
      }
      setShowRemindersModal(false);
      showToast("Reminder preferences saved!");
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Unable to save reminder preferences");
    } finally {
      setIsSavingReminders(false);
    }
  };

  const loadError =
    eventsError ||
    consultationResource.error ||
    agendaResource.error ||
    scheduleResource.error ||
    profileResource.error ||
    actionError;

  return (
    <div className="max-w-7xl mx-auto space-y-4 sm:space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2.5">
        <div>
          <h1 className="text-sm sm:text-base lg:text-lg font-extrabold text-slate-900 tracking-tight uppercase">
            Live Event Schedule
          </h1>
          <p className="text-[11px] sm:text-xs text-slate-500 font-medium">
            Interactive workshops, keynote speakers, and live exhibitor product demos.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleDownloadAgenda}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200/80 rounded-xl text-slate-700 text-[11px] font-bold hover:bg-slate-50 transition-all shadow-2xs"
          >
            <Download className="w-3.5 h-3.5 text-orange-600" />
            <span>Download</span>
          </button>
          <button
            type="button"
            onClick={() => setShowRemindersModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-orange-600 text-white rounded-xl text-[11px] font-bold hover:bg-orange-700 transition-all shadow-xs"
          >
            <Bell className="w-3.5 h-3.5" />
            <span>Reminders</span>
          </button>
        </div>
      </div>

      {loadError && (
        <div className="rounded-xl border border-red-100 bg-white px-3.5 py-2.5 text-[11px] font-semibold text-red-600">
          {loadError}
        </div>
      )}

      {consultationResource.loading ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 text-center text-[11px] text-slate-500">
          Loading consultations...
        </div>
      ) : consultations.length > 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarCheck className="w-4 h-4 text-orange-600" />
              <h2 className="text-xs sm:text-sm font-extrabold text-slate-900 uppercase tracking-tight">
                My 1-on-1 Booth Consultations ({consultations.length})
              </h2>
            </div>
            <Link
              href="/dashboard/customer/booths"
              className="text-[11px] font-bold text-orange-600 hover:text-orange-700 shrink-0"
            >
              Book another booth
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {consultations.slice(0, 4).map((item) => (
              <div key={item.id} className="rounded-xl border border-slate-200/80 p-3 flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-mono font-bold text-slate-400">{item.id}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold border whitespace-nowrap shrink-0 ${
                        item.status === "confirmed"
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : item.status === "declined"
                            ? "bg-slate-100 text-slate-600 border-slate-200"
                            : "bg-amber-50 text-amber-700 border-amber-200"
                      }`}
                    >
                      {item.status === "confirmed" ? "Confirmed" : item.status === "declined" ? "Declined" : "Pending"}
                    </span>
                    <span className="text-[11px] font-bold text-orange-600">{item.slot}</span>
                  </div>
                  <p className="text-xs font-extrabold text-slate-900 truncate">{item.boothName}</p>
                  <p className="text-[11px] text-slate-600 line-clamp-1">{item.topic}</p>
                  <p className="text-[10px] text-slate-400">{item.date}</p>
                  {item.responseNote && (
                    <p className="text-[11px] text-slate-500 italic line-clamp-1">
                      &ldquo;{item.responseNote}&rdquo;
                    </p>
                  )}
                </div>
                {item.status === "confirmed" && item.meetingLink && (
                  <a
                    href={item.meetingLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 text-white text-[11px] font-bold hover:bg-slate-800 shrink-0"
                  >
                    <span>Join</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <div className="flex flex-col md:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search session title, speaker, or hall..."
            className="w-full pl-8 pr-7 py-2 bg-white border border-slate-200/80 rounded-xl text-xs font-medium outline-none focus:border-orange-500 shadow-2xs"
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
          {["All", "Keynote", "Panel", "Workshop", "Demo", "Main Stage"].map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`px-3.5 py-1.5 rounded-xl text-[11px] font-bold shrink-0 transition-all ${
                activeTab === tab
                  ? "bg-orange-600 text-white shadow-xs"
                  : "bg-white border border-slate-200/80 text-slate-600 hover:bg-slate-50"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden divide-y divide-slate-100">
        {eventsLoading || agendaResource.loading ? (
          <p className="p-6 text-center text-[11px] text-slate-500">Loading sessions...</p>
        ) : filteredEvents.length === 0 ? (
          <p className="p-6 text-center text-[11px] text-slate-500">No sessions found</p>
        ) : (
          filteredEvents.map((session) => {
            const isSaved = savedByKey.has(session.saveKey);
            return (
              <div
                key={session.id}
                className="p-3.5 sm:p-4 hover:bg-slate-50/60 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider">
                    <div className="flex items-center gap-1.5 min-w-0 truncate">
                      <span className="text-slate-900 font-extrabold shrink-0">{session.time}</span>
                      {session.duration && (
                        <>
                          <span className="text-slate-300">•</span>
                          <span className="text-slate-400 shrink-0">{session.duration}</span>
                        </>
                      )}
                      <span className="text-slate-300">•</span>
                      <span className="text-orange-600 shrink-0">{session.type}</span>
                      <span className="text-slate-300">•</span>
                      <span className="text-slate-500 truncate">{session.track}</span>
                    </div>
                    <span
                      className={`shrink-0 font-extrabold whitespace-nowrap ${
                        session.status === "Live"
                          ? "text-red-600"
                          : session.status === "Completed"
                            ? "text-slate-400"
                            : "text-emerald-600"
                      }`}
                    >
                      {session.status === "Live" ? "● LIVE NOW" : session.status}
                    </span>
                  </div>

                  <h3 className="text-xs sm:text-sm font-bold text-slate-900 leading-snug">
                    {session.title}
                  </h3>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <p className="text-[11px] text-slate-500 truncate">
                      <span className="font-semibold text-slate-700">{session.speaker}</span>
                      <span className="mx-1.5 text-slate-300">•</span>
                      <span>{session.role}</span>
                    </p>

                    <div className="shrink-0">
                      {session.status === "Live" ? (
                        <Link
                          href={session.href}
                          className="inline-flex items-center gap-1 bg-orange-600 text-white font-bold text-[11px] px-3 py-1.5 rounded-lg hover:bg-orange-700 transition-all shadow-2xs"
                        >
                          <Video className="w-3 h-3" />
                          <span>Join Live</span>
                        </Link>
                      ) : session.status === "Completed" ? (
                        <span className="text-[11px] font-bold text-slate-400">Ended</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleToggleSaveSlot(session)}
                          className={`inline-flex items-center gap-1 font-bold text-[11px] px-3 py-1.5 rounded-lg transition-all ${
                            isSaved
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100"
                              : "bg-slate-900 text-white hover:bg-orange-600"
                          }`}
                        >
                          <span>{isSaved ? "Saved ✓" : "Save Slot"}</span>
                          {!isSaved && <ArrowRight className="w-3 h-3" />}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {toastMsg && (
        <div className="fixed top-6 right-4 sm:right-8 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-xl shadow-lg text-xs font-bold flex items-center gap-2">
          <Bell className="w-3.5 h-3.5 text-orange-400 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      <Modal
        isOpen={showRemindersModal}
        onClose={() => setShowRemindersModal(false)}
        title="Session Reminders"
        maxWidth="md"
      >
        <div className="space-y-3">
          {[
            { key: "email15Min" as const, label: "Email 15 mins before saved sessions" },
            { key: "pushLive" as const, label: "Browser alert when keynote goes live" },
            { key: "smsUrgent" as const, label: "SMS updates for schedule changes" },
          ].map((item) => (
            <div
              key={item.key}
              className="flex items-center justify-between gap-3 py-1.5 border-b border-slate-100 last:border-0"
            >
              <span className="text-xs font-medium text-slate-700">{item.label}</span>
              <button
                type="button"
                role="switch"
                aria-checked={reminders[item.key]}
                onClick={() => setReminders((prev) => ({ ...prev, [item.key]: !prev[item.key] }))}
                className={`w-10 h-5 rounded-full transition-colors p-0.5 shrink-0 ${
                  reminders[item.key] ? "bg-orange-600" : "bg-slate-200"
                }`}
              >
                <span
                  className={`block w-4 h-4 rounded-full bg-white shadow-xs transition-transform ${
                    reminders[item.key] ? "translate-x-5" : "translate-x-0"
                  }`}
                />
              </button>
            </div>
          ))}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowRemindersModal(false)}
              className="px-3.5 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void handleSaveReminders()}
              disabled={isSavingReminders}
              className="px-4 py-2 rounded-xl bg-orange-600 text-white text-xs font-bold hover:bg-orange-700 disabled:opacity-50"
            >
              {isSavingReminders ? "Saving..." : "Save"}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
