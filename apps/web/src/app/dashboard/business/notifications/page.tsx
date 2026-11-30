"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck, Trash2 } from "lucide-react";
import type { PlatformItem } from "@/lib/api";
import { usePlatformResource } from "@/lib/usePlatformResource";
import ResourceState, { recordBool, recordText } from "../_components/resource-state";

type NotificationCategory = "event" | "payment" | "reward" | "system";

interface BusinessNotification {
    id: string;
    title: string;
    message: string;
    category: NotificationCategory;
    href: string;
    read: boolean;
    createdAt: string;
}

const FILTERS = [
    { id: "all", label: "All" },
    { id: "unread", label: "Unread" },
    { id: "event", label: "Events" },
    { id: "payment", label: "Payments" },
    { id: "reward", label: "Rewards" },
    { id: "system", label: "System" },
] as const;

function normalizeCategory(value: string): NotificationCategory {
    if (value === "event" || value === "payment" || value === "reward") return value;
    return "system";
}

function formatTime(value: string) {
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return "Unknown";
    return parsed.toLocaleString("en-GB", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
    });
}

function categoryColor(category: NotificationCategory) {
    if (category === "event") return "text-orange-600";
    if (category === "payment") return "text-emerald-600";
    if (category === "reward") return "text-purple-600";
    return "text-blue-600";
}

export default function BusinessNotificationsPage() {
    const router = useRouter();
    const notificationsResource = usePlatformResource<PlatformItem>("business_notification");
    const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("all");
    const [deleteTarget, setDeleteTarget] = useState<BusinessNotification | "all" | null>(null);
    const [actionError, setActionError] = useState<string | null>(null);
    const [isSaving, setIsSaving] = useState(false);

    const notifications: BusinessNotification[] = (notificationsResource.data ?? []).map((item) => ({
        id: item.id,
        title: recordText(item, ["title"], "Notification"),
        message: recordText(item, ["message", "description"], ""),
        category: normalizeCategory(recordText(item, ["category"], "system")),
        href: recordText(item, ["href"], "/dashboard/business"),
        read: recordBool(item, ["read"], false),
        createdAt: formatTime(recordText(item, ["createdAt"], item.createdAt)),
    }));

    const unreadCount = notifications.filter((item) => !item.read).length;
    const filtered = notifications.filter((item) => {
        if (filter === "all") return true;
        if (filter === "unread") return !item.read;
        return item.category === filter;
    });

    const handleMarkAllRead = async () => {
        setIsSaving(true);
        setActionError(null);
        try {
            await Promise.all(
                notifications
                    .filter((item) => !item.read)
                    .map((item) => notificationsResource.update(item.id, { read: true, readAt: new Date().toISOString() })),
            );
        } catch (err) {
            setActionError(err instanceof Error ? err.message : "Unable to update notifications");
        } finally {
            setIsSaving(false);
        }
    };

    const handleOpenItem = async (item: BusinessNotification) => {
        if (!item.read) {
            try {
                await notificationsResource.update(item.id, { read: true, readAt: new Date().toISOString() });
            } catch (err) {
                setActionError(err instanceof Error ? err.message : "Unable to update notification");
            }
        }
        router.push(item.href);
    };

    const handleConfirmDelete = async () => {
        if (!deleteTarget) return;
        setIsSaving(true);
        setActionError(null);
        try {
            if (deleteTarget === "all") {
                await Promise.all(notifications.map((item) => notificationsResource.remove(item.id)));
            } else {
                await notificationsResource.remove(deleteTarget.id);
            }
            setDeleteTarget(null);
        } catch (err) {
            setActionError(err instanceof Error ? err.message : "Unable to delete notifications");
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="max-w-5xl mx-auto space-y-4 sm:space-y-5 pb-24 lg:pb-12">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                    <h1 className="text-sm sm:text-base lg:text-lg font-extrabold text-slate-900 tracking-tight uppercase">Notifications</h1>
                    <p className="text-[11px] sm:text-xs text-slate-500 font-medium">
                        {unreadCount > 0
                            ? `${unreadCount} unread alert${unreadCount === 1 ? "" : "s"} synced with your Central Hub account.`
                            : "All caught up with your Central Hub & Expo alerts."}
                    </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                    {unreadCount > 0 && (
                        <button
                            type="button"
                            onClick={() => void handleMarkAllRead()}
                            disabled={isSaving}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-700 hover:border-orange-500 hover:text-orange-600 transition-colors cursor-pointer shadow-2xs disabled:opacity-60 whitespace-nowrap shrink-0"
                        >
                            <CheckCheck className="w-3.5 h-3.5 text-orange-600" /> Mark All Read
                        </button>
                    )}
                    {notifications.length > 0 && (
                        <button
                            type="button"
                            onClick={() => setDeleteTarget("all")}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-red-600 hover:bg-red-50 hover:border-red-200 transition-colors cursor-pointer shadow-2xs whitespace-nowrap shrink-0"
                        >
                            <Trash2 className="w-3.5 h-3.5" /> Clear All
                        </button>
                    )}
                </div>
            </div>

            {(notificationsResource.error || actionError) && (
                <div className="bg-white rounded-xl border border-red-100 px-4 py-3 text-xs font-medium text-red-600">
                    {actionError || notificationsResource.error}
                </div>
            )}

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 pb-0.5">
                {FILTERS.map((tab) => {
                    const count = tab.id === "all" ? notifications.length : tab.id === "unread" ? unreadCount : notifications.filter((item) => item.category === tab.id).length;
                    return (
                        <button
                            key={tab.id}
                            type="button"
                            onClick={() => setFilter(tab.id)}
                            className={`px-3.5 py-1.5 rounded-xl text-[11px] font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                                filter === tab.id ? "bg-orange-600 text-white shadow-xs" : "bg-white border border-slate-200/80 text-slate-600 hover:bg-slate-50"
                            }`}
                        >
                            {tab.label} ({count})
                        </button>
                    );
                })}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden divide-y divide-slate-100">
                <ResourceState loading={notificationsResource.loading} error={notificationsResource.error} empty={filtered.length === 0} emptyText="No notifications">
                    {filtered.map((item) => (
                        <div key={item.id} className="p-3.5 sm:p-4 hover:bg-slate-50/70 transition-colors flex items-start gap-3">
                            <button type="button" onClick={() => void handleOpenItem(item)} className="flex items-start gap-3 flex-1 min-w-0 text-left">
                                <div className={`w-9 h-9 rounded-xl bg-slate-50 flex items-center justify-center shrink-0 ${categoryColor(item.category)} ${item.read ? "opacity-70" : ""}`}>
                                    <Bell className="w-4 h-4" />
                                </div>
                                <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                        <span className={`text-xs sm:text-sm truncate ${item.read ? "font-semibold text-slate-600" : "font-extrabold text-slate-900"}`}>{item.title}</span>
                                        {!item.read && <span className="w-1.5 h-1.5 rounded-full bg-orange-600 shrink-0" />}
                                    </div>
                                    <p className="text-[11px] sm:text-xs text-slate-500 leading-relaxed mt-0.5 line-clamp-2">{item.message}</p>
                                    <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-1">{item.category} • {item.createdAt}</div>
                                </div>
                            </button>
                            <button
                                type="button"
                                onClick={() => setDeleteTarget(item)}
                                className="w-8 h-8 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 flex items-center justify-center shrink-0"
                                aria-label="Delete notification"
                            >
                                <Trash2 className="w-3.5 h-3.5" />
                            </button>
                        </div>
                    ))}
                </ResourceState>
            </div>

            {deleteTarget && (
                <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl w-full max-w-sm p-5 shadow-xl space-y-3">
                        <h2 className="text-sm font-extrabold text-slate-900">{deleteTarget === "all" ? "Clear all notifications?" : "Delete notification?"}</h2>
                        <p className="text-xs text-slate-500">This removes {deleteTarget === "all" ? "all recorded notifications" : "the selected notification"}.</p>
                        {actionError && <p className="text-xs font-bold text-red-600">{actionError}</p>}
                        <div className="flex justify-end gap-2 pt-1">
                            <button type="button" onClick={() => setDeleteTarget(null)} className="px-3.5 py-2 border border-slate-200 rounded-lg text-xs font-bold text-slate-600">
                                Cancel
                            </button>
                            <button type="button" onClick={() => void handleConfirmDelete()} disabled={isSaving} className="px-4 py-2 bg-red-600 text-white rounded-lg text-xs font-bold hover:bg-red-700 disabled:opacity-60 whitespace-nowrap shrink-0">
                                {isSaving ? "Deleting..." : "Delete"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
