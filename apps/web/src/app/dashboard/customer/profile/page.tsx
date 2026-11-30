"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle2, ShieldCheck, Ticket, Wallet, X } from "lucide-react";
import { getStoredUser } from "@/lib/auth";
import type { PlatformItem } from "@/lib/api";
import { usePlatformResource } from "@/lib/usePlatformResource";
import { initialsOf, recordText } from "../customerApi";

interface ProfileState {
  fullName: string;
  email: string;
  phone: string;
  country: string;
  organization: string;
  roleTitle: string;
  chsId: string;
  passportTier: string;
  passportCode: string;
  mcomPoints: string;
}

const EMPTY_PROFILE: ProfileState = {
  fullName: "",
  email: "",
  phone: "",
  country: "",
  organization: "",
  roleTitle: "",
  chsId: "",
  passportTier: "",
  passportCode: "",
  mcomPoints: "",
};

export default function CustomerProfilePage() {
  const profileResource = usePlatformResource<PlatformItem>("user_profile");
  const [profile, setProfile] = useState<ProfileState>(EMPTY_PROFILE);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const stored = getStoredUser();
    const record = profileResource.data?.[0];
    setProfile({
      fullName: recordText(record, ["fullName"], stored?.name || ""),
      email: recordText(record, ["email"], stored?.email || ""),
      phone: recordText(record, ["phone"], ""),
      country: recordText(record, ["country"], ""),
      organization: recordText(record, ["organization"], ""),
      roleTitle: recordText(record, ["roleTitle"], ""),
      chsId: recordText(record, ["chsId"], ""),
      passportTier: recordText(record, ["passportTier"], ""),
      passportCode: recordText(record, ["passportCode"], ""),
      mcomPoints: recordText(record, ["mcomPoints"], ""),
    });
  }, [profileResource.data]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setActionError(null);
    setSavedSuccess(false);
    try {
      const existing = profileResource.data?.[0];
      const payload: Record<string, unknown> = {
        recordType: "customer_profile",
        fullName: profile.fullName,
        email: profile.email,
        phone: profile.phone,
        country: profile.country,
        organization: profile.organization,
        roleTitle: profile.roleTitle,
        chsId: profile.chsId,
        passportTier: profile.passportTier,
        passportCode: profile.passportCode,
        mcomPoints: profile.mcomPoints,
      };
      if (existing) {
        await profileResource.update(existing.id, payload);
      } else {
        await profileResource.create(payload);
      }
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Unable to save profile");
    } finally {
      setIsSaving(false);
    }
  };

  const hasIdentity = Boolean(profile.fullName);
  const displayName = profile.fullName || "Profile not connected";
  const initials = initialsOf(profile.fullName);

  return (
    <div className="max-w-4xl mx-auto space-y-4 sm:space-y-6 pb-12">
      <div className="pb-3 border-b border-slate-200">
        <div className="flex items-center gap-2">
          <h1 className="text-base sm:text-xl font-extrabold text-slate-900 tracking-tight uppercase">
            Profile Settings
          </h1>
          {hasIdentity && (
            <span className="text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider text-emerald-600 flex items-center gap-1 whitespace-nowrap shrink-0">
              <ShieldCheck className="w-3.5 h-3.5" />
              Signed in
            </span>
          )}
        </div>
        <p className="text-xs sm:text-sm text-slate-500 font-medium mt-0.5">
          Profile details are persisted to your customer record through the expo API.
        </p>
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
              <p className="text-xs font-bold text-white">Profile saved</p>
              <p className="text-[11px] text-slate-300 leading-snug mt-0.5">
                Changes were stored through the expo API.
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

      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-3.5">
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-slate-900 text-white flex items-center justify-center text-xl font-extrabold shrink-0">
              {initials}
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900">{displayName}</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {profile.roleTitle || profile.organization || "No role or organization available"}
              </p>
              {profile.chsId && (
                <div className="text-[11px] font-mono font-bold text-slate-600 mt-1">
                  ID: {profile.chsId}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-100">
          <div className="sm:pr-4 space-y-1 pt-3 sm:pt-0">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block whitespace-nowrap shrink-0">
              Digital Passport
            </span>
            <p className="text-xs font-mono font-bold text-slate-900">
              {profile.passportCode || "Not linked"}
            </p>
            <span className="text-[10px] text-slate-500 font-medium">
              {profile.passportCode ? "Passport linked" : "No pass linked"}
            </span>
          </div>

          <div className="sm:px-4 space-y-1 pt-3 sm:pt-0">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block whitespace-nowrap shrink-0">
              Unified Wallet
            </span>
            <p className="text-xs font-bold text-slate-900 flex items-center gap-1">
              <Wallet className="w-3.5 h-3.5 text-orange-600 shrink-0" />
              {profile.mcomPoints || "No balance recorded"}
            </p>
            <span className="text-[10px] text-slate-500 font-medium">Synced from rewards ledger</span>
          </div>

          <div className="sm:pl-4 space-y-1 pt-3 sm:pt-0">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block whitespace-nowrap shrink-0">
              Passport Tier
            </span>
            <p className="text-xs font-bold text-slate-900 flex items-center gap-1">
              <Ticket className="w-3.5 h-3.5 text-orange-600 shrink-0" />
              {profile.passportTier || "Not available"}
            </p>
            <span className="text-[10px] text-slate-500 font-medium">Stored on your profile</span>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-4 sm:p-6 space-y-5">
        <div>
          <h2 className="text-xs sm:text-sm font-bold text-slate-900 uppercase tracking-wider">
            Personal &amp; Professional Information
          </h2>
          <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5">
            Editable fields are persisted through the customer profile API.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-700">Full Name</label>
            <input
              type="text"
              value={profile.fullName}
              onChange={(e) => setProfile({ ...profile, fullName: e.target.value })}
              placeholder="Enter your name"
              className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-900 font-medium focus:outline-none focus:border-orange-500 transition-all"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-700">Email Address</label>
            <input
              type="email"
              value={profile.email}
              disabled
              placeholder="Not provided"
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-500 font-medium cursor-not-allowed"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-700">Phone Number</label>
            <input
              type="tel"
              value={profile.phone}
              onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
              placeholder="Enter your phone number"
              className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-900 font-medium focus:outline-none focus:border-orange-500 transition-all"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-700">Country / Region</label>
            <input
              type="text"
              value={profile.country}
              onChange={(e) => setProfile({ ...profile, country: e.target.value })}
              placeholder="Enter your country"
              className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-900 font-medium focus:outline-none focus:border-orange-500 transition-all"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-700">Organization / Company</label>
            <input
              type="text"
              value={profile.organization}
              onChange={(e) => setProfile({ ...profile, organization: e.target.value })}
              placeholder="Enter your organization"
              className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-900 font-medium focus:outline-none focus:border-orange-500 transition-all"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-700">Job Title / Role</label>
            <input
              type="text"
              value={profile.roleTitle}
              onChange={(e) => setProfile({ ...profile, roleTitle: e.target.value })}
              placeholder="Enter your role"
              className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-900 font-medium focus:outline-none focus:border-orange-500 transition-all"
            />
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <p className="text-[11px] text-slate-400">Signed-in email is read-only</p>
          <button
            type="submit"
            disabled={isSaving}
            className="w-full sm:w-auto px-5 py-2.5 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-bold uppercase tracking-wider transition-all shadow-xs active:scale-95 disabled:opacity-50"
          >
            {isSaving ? "Saving..." : "Save Profile Changes"}
          </button>
        </div>
      </form>
    </div>
  );
}
