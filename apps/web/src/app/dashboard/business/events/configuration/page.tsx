"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ShieldCheck, Bell, Video, Lock } from "lucide-react";
import type { PlatformItem } from "@/lib/api";
import { usePlatformResource } from "@/lib/usePlatformResource";
import { recordBool } from "../../_components/resource-state";

type SettingKey =
  | "enforceAccessPassGate"
  | "autoSyncMcomProducts"
  | "allowChsLiveChat"
  | "sendPassReminders";

const DEFAULT_SETTINGS: Record<SettingKey, boolean> = {
  enforceAccessPassGate: true,
  autoSyncMcomProducts: true,
  allowChsLiveChat: true,
  sendPassReminders: true,
};

export default function EventConfigurationPage() {
  const configResource = usePlatformResource<PlatformItem>("event_configuration");
  const [settingsDraft, setSettingsDraft] = useState<Record<SettingKey, boolean> | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const existing = configResource.data?.[0];
  const settings: Record<SettingKey, boolean> = settingsDraft ??
    (existing
      ? {
          enforceAccessPassGate: recordBool(existing, ["enforceAccessPassGate"], true),
          autoSyncMcomProducts: recordBool(existing, ["autoSyncMcomProducts"], true),
          allowChsLiveChat: recordBool(existing, ["allowChsLiveChat"], true),
          sendPassReminders: recordBool(existing, ["sendPassReminders"], true),
        }
      : DEFAULT_SETTINGS);

  const toggleSetting = (key: SettingKey) => {
    setSettingsDraft({ ...settings, [key]: !settings[key] });
  };

  const handleSave = async () => {
    setIsSaving(true);
    setSaveError(null);
    try {
      if (existing) {
        await configResource.update(existing.id, settings);
      } else {
        await configResource.create(settings);
      }
      setSettingsDraft(null);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Unable to save rules");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-slate-200/80">
        <div>
          <Link
            href="/dashboard/business/events"
            className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-500 hover:text-orange-600 uppercase tracking-wider mb-1 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to My Events
          </Link>
          <h1 className="text-sm sm:text-base lg:text-lg font-extrabold text-slate-900 tracking-tight uppercase">
            Event Lobby &amp; Access Gate Configuration
          </h1>
          <p className="text-[11px] sm:text-xs text-slate-500 font-medium mt-0.5">
            Configure Event Day Access Pass gating, MCOM Mall shelf overlays, and CHS chat rules.
          </p>
        </div>

        <button
          onClick={() => void handleSave()}
          disabled={isSaving}
          className="px-4 py-1.5 bg-orange-600 text-white rounded-lg text-[11px] font-bold uppercase tracking-wider hover:bg-orange-700 transition-all self-start sm:self-auto disabled:opacity-60 whitespace-nowrap shrink-0"
        >
          {isSaving ? "Saving..." : "Save"}
        </button>
      </div>

      {(saveError || configResource.error) && (
        <div className="bg-white rounded-xl border border-red-100 px-4 py-3 text-xs font-medium text-red-600">
          {saveError || configResource.error}
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm divide-y divide-slate-100">
        {[
          {
            key: "enforceAccessPassGate" as const,
            title: "Enforce Event Day Access Pass Gate",
            desc: "Require visitors to hold a valid paid, seasonal, or MCOM Reward pass before entering the live event lobby.",
            icon: Lock,
          },
          {
            key: "autoSyncMcomProducts" as const,
            title: "Pin MCOM Mall Product Shelf Inside Live Lobby",
            desc: "Display your synced MCOM Mall products with direct 'Buy Now' checkout links underneath your livestream.",
            icon: Video,
          },
          {
            key: "allowChsLiveChat" as const,
            title: "Enable CHS Live Booth Chat & AI Assistant",
            desc: "Route attendee questions during live sessions directly to your Central Hub Solution (CHS) inbox.",
            icon: ShieldCheck,
          },
          {
            key: "sendPassReminders" as const,
            title: "Automated 24h & 1h Event Pass Reminders",
            desc: "Send QR access pass reminders to registered attendees prior to session start.",
            icon: Bell,
          },
        ].map((item) => (
          <div key={item.key} className="p-3.5 sm:p-4 flex items-center justify-between gap-4">
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex items-center gap-1.5">
                <item.icon className="w-3.5 h-3.5 text-orange-600 shrink-0" />
                <p className="text-xs sm:text-sm font-bold text-slate-900">{item.title}</p>
              </div>
              <p className="text-[11px] text-slate-500">{item.desc}</p>
            </div>

            <button
              type="button"
              onClick={() => toggleSetting(item.key)}
              className={`w-10 h-5.5 rounded-full transition-colors p-0.5 shrink-0 ${
                settings[item.key] ? "bg-orange-600" : "bg-slate-200"
              }`}
              aria-label={`Toggle ${item.title}`}
            >
              <div
                className={`w-4 h-4 rounded-full bg-white shadow transition-transform ${
                  settings[item.key] ? "translate-x-4.5" : "translate-x-0"
                }`}
              />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
