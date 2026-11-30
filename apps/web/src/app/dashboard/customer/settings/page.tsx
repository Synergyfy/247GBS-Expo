"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Bell, Tv, ShieldCheck, Smartphone, CheckCircle2, X } from "lucide-react";
import { getStoredUser } from "@/lib/auth";
import type { PlatformItem } from "@/lib/api";
import { usePlatformResource } from "@/lib/usePlatformResource";
import { recordData, recordText } from "../customerApi";

interface Preferences {
  streamQuality: string;
  autoplayDemos: boolean;
  chatNotifications: boolean;
  sessionAlerts: boolean;
  rewardDropAlerts: boolean;
  autoLockPassport: boolean;
}

const DEFAULT_PREFERENCES: Preferences = {
  streamQuality: "1080p",
  autoplayDemos: true,
  chatNotifications: true,
  sessionAlerts: true,
  rewardDropAlerts: true,
  autoLockPassport: false,
};

export default function CustomerSettingsPage() {
  const profileResource = usePlatformResource<PlatformItem>("user_profile");
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [sessionEmail, setSessionEmail] = useState("");
  const [preferences, setPreferences] = useState<Preferences>(DEFAULT_PREFERENCES);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const stored = getStoredUser();
    setSessionEmail(stored?.email || "");
  }, []);

  useEffect(() => {
    const record = profileResource.data?.[0];
    if (!record) return;
    const stored = record.preferences;
    if (!stored || typeof stored !== "object") return;
    setPreferences({
      streamQuality: recordText(stored as Record<string, unknown>, ["streamQuality"], DEFAULT_PREFERENCES.streamQuality),
      autoplayDemos: (stored as Record<string, unknown>).autoplayDemos === true,
      chatNotifications: (stored as Record<string, unknown>).chatNotifications === true,
      sessionAlerts: (stored as Record<string, unknown>).sessionAlerts === true,
      rewardDropAlerts: (stored as Record<string, unknown>).rewardDropAlerts === true,
      autoLockPassport: (stored as Record<string, unknown>).autoLockPassport === true,
    });
  }, [profileResource.data]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setActionError(null);
    setSavedSuccess(false);
    try {
      const existing = profileResource.data?.[0];
      const stored = getStoredUser();
      const payload: Record<string, unknown> = {
        ...(existing ? recordData(existing) : {}),
        recordType: "customer_profile",
        fullName: recordText(existing || {}, ["fullName"], stored?.name || ""),
        email: recordText(existing || {}, ["email"], stored?.email || ""),
        preferences,
      };
      if (existing) {
        await profileResource.update(existing.id, payload);
      } else {
        await profileResource.create(payload);
      }
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Unable to save settings");
    } finally {
      setIsSaving(false);
    }
  };

  const update = <K extends keyof Preferences>(key: K, value: Preferences[K]) => {
    setPreferences((prev) => ({ ...prev, [key]: value }));
  };

  return (
    <div className="max-w-4xl mx-auto space-y-4 sm:space-y-6 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <h1 className="text-base sm:text-xl font-extrabold text-slate-900 tracking-tight uppercase">
            Account Settings
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 font-medium mt-0.5">
            Configure live stream preferences, session notifications, and account security.
          </p>
        </div>
      </div>

      {(profileResource.error || actionError) && (
        <div className="rounded-xl border border-red-100 bg-white px-4 py-3 text-xs font-semibold text-red-600">
          {actionError || profileResource.error}
        </div>
      )}

      <AnimatePresence>
        {savedSuccess && (
          <motion.div
            initial={{ opacity: 0, y: -24, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -24, scale: 0.95 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className="fixed top-6 right-4 sm:right-8 z-50 bg-slate-900 text-white p-3.5 sm:p-4 rounded-2xl shadow-2xl border border-white/10 flex items-start sm:items-center gap-3 max-w-sm sm:max-w-md"
          >
            <div className="w-8 h-8 rounded-xl bg-emerald-600 flex items-center justify-center shrink-0 text-white shadow-xs">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <div className="min-w-0 pr-1">
              <p className="text-xs font-bold text-white">Settings saved</p>
              <p className="text-[11px] text-slate-300 leading-snug mt-0.5">
                Preferences were stored through the expo API.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSavedSuccess(false)}
              className="text-slate-400 hover:text-white p-1 rounded-lg ml-auto shrink-0 transition-colors"
              aria-label="Dismiss"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <form onSubmit={handleSave} className="space-y-5">
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-4 sm:p-6 space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
            <div className="w-8 h-8 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center shrink-0">
              <Tv className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-xs sm:text-sm font-bold text-slate-900 uppercase tracking-wider">
                Expo Stage &amp; Stream Playback
              </h2>
              <p className="text-[11px] text-slate-500">
                Adjust visual quality and interactive presentation settings.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700">Default Stream Quality</label>
              <select
                value={preferences.streamQuality}
                onChange={(e) => update("streamQuality", e.target.value)}
                className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-900 font-medium focus:outline-none focus:border-orange-500 transition-all"
              >
                <option value="auto">Auto (Adaptive Bitrate)</option>
                <option value="1080p">1080p Full HD</option>
                <option value="720p">720p Mobile Data Saver</option>
                <option value="4k">4K Ultra HD</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700">Expo Timezone Display</label>
              <input
                type="text"
                disabled
                value={Intl.DateTimeFormat().resolvedOptions().timeZone || "Local timezone"}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-500 font-medium cursor-not-allowed"
              />
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100">
            <label className="flex items-center justify-between gap-3 py-3 cursor-pointer">
              <div>
                <span className="text-xs font-bold text-slate-900 block">Autoplay Booth Product Demos</span>
                <span className="text-[11px] text-slate-500 block mt-0.5">
                  Begin video demo playback when navigating into an exhibitor booth.
                </span>
              </div>
              <input
                type="checkbox"
                checked={preferences.autoplayDemos}
                onChange={(e) => update("autoplayDemos", e.target.checked)}
                className="w-4 h-4 rounded text-orange-600 focus:ring-orange-500 accent-orange-600 shrink-0"
              />
            </label>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-4 sm:p-6 space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
            <div className="w-8 h-8 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center shrink-0">
              <Bell className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-xs sm:text-sm font-bold text-slate-900 uppercase tracking-wider">
                Event Alerts &amp; Communications
              </h2>
              <p className="text-[11px] text-slate-500">
                Choose how and when to receive notifications during the expo.
              </p>
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            <label className="flex items-center justify-between gap-3 py-3 cursor-pointer">
              <div>
                <span className="text-xs font-bold text-slate-900 block">Keynote Session Reminders</span>
                <span className="text-[11px] text-slate-500 block mt-0.5">
                  Receive an alert 15 minutes before your reserved sessions begin.
                </span>
              </div>
              <input
                type="checkbox"
                checked={preferences.sessionAlerts}
                onChange={(e) => update("sessionAlerts", e.target.checked)}
                className="w-4 h-4 rounded text-orange-600 focus:ring-orange-500 accent-orange-600 shrink-0"
              />
            </label>

            <label className="flex items-center justify-between gap-3 py-3 cursor-pointer">
              <div>
                <span className="text-xs font-bold text-slate-900 block">Exhibitor Chat Messages</span>
                <span className="text-[11px] text-slate-500 block mt-0.5">
                  Notify when a booth specialist replies to your questions.
                </span>
              </div>
              <input
                type="checkbox"
                checked={preferences.chatNotifications}
                onChange={(e) => update("chatNotifications", e.target.checked)}
                className="w-4 h-4 rounded text-orange-600 focus:ring-orange-500 accent-orange-600 shrink-0"
              />
            </label>

            <label className="flex items-center justify-between gap-3 py-3 cursor-pointer">
              <div>
                <span className="text-xs font-bold text-slate-900 block">MCOM Rewards &amp; Gift Quota Drops</span>
                <span className="text-[11px] text-slate-500 block mt-0.5">
                  Get notified when live stages drop attendee bonus points.
                </span>
              </div>
              <input
                type="checkbox"
                checked={preferences.rewardDropAlerts}
                onChange={(e) => update("rewardDropAlerts", e.target.checked)}
                className="w-4 h-4 rounded text-orange-600 focus:ring-orange-500 accent-orange-600 shrink-0"
              />
            </label>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-4 sm:p-6 space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
            <div className="w-8 h-8 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-xs sm:text-sm font-bold text-slate-900 uppercase tracking-wider">
                Security &amp; Connected Pass Sessions
              </h2>
              <p className="text-[11px] text-slate-500">
                Single sign-on status and active digital passport devices.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between py-3 border-b border-slate-100 gap-2">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg border border-slate-200 text-slate-500 flex items-center justify-center shrink-0">
                  <Smartphone className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-900">Current Web Session</div>
                  <p className="text-[11px] text-slate-500">
                    {sessionEmail || "No session details available"}
                  </p>
                </div>
              </div>
              <span className="text-[11px] font-bold text-slate-400 self-start sm:self-auto whitespace-nowrap shrink-0">
                {sessionEmail ? "Signed in" : "Not verified"}
              </span>
            </div>

            <label className="flex items-center justify-between gap-3 py-3 cursor-pointer">
              <div>
                <span className="text-xs font-bold text-slate-900 block">Auto-Lock Passport Code After Verification</span>
                <span className="text-[11px] text-slate-500 block mt-0.5">
                  Require fresh authentication before displaying your QR pass code again.
                </span>
              </div>
              <input
                type="checkbox"
                checked={preferences.autoLockPassport}
                onChange={(e) => update("autoLockPassport", e.target.checked)}
                className="w-4 h-4 rounded text-orange-600 focus:ring-orange-500 accent-orange-600 shrink-0"
              />
            </label>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-3 pt-2">
          <button
            type="submit"
            disabled={isSaving}
            className="w-full sm:w-auto px-6 py-2.5 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-bold uppercase tracking-wider transition-all shadow-xs active:scale-95 disabled:opacity-50"
          >
            {isSaving ? "Saving..." : "Save Account Settings"}
          </button>
        </div>
      </form>
    </div>
  );
}
