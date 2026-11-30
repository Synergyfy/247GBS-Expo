"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Bell, CheckCheck, CheckCircle2, Trash2 } from "lucide-react";
import Modal from "@/app/component/Modal";
import type { PlatformItem } from "@/lib/api";
import { usePlatformResource } from "@/lib/usePlatformResource";
import { formatDate, recordData, recordText } from "../customerApi";

type Category = "event" | "payment" | "reward" | "system";

interface AppNotification {
  id: string;
  title: string;
  message: string;
  category: Category;
  createdAt: string;
  read: boolean;
  href: string;
}

function mapNotification(record: PlatformItem): AppNotification {
  const source = record as Record<string, unknown>;
  const category = recordText(source, ["category", "type"], "system").toLowerCase();
  const createdAt = recordText(source, ["createdAtLabel", "date", "displayDate"], "");
  return {
    id: record.id,
    title: recordText(source, ["title", "subject"], record.key || "Notification"),
    message: recordText(source, ["message", "body", "description"], ""),
    category:
      category === "event" || category === "payment" || category === "reward"
        ? category
        : "system",
    createdAt: createdAt || formatDate(record.createdAt),
    read: source.read === true || ["read", "READ"].includes(record.status),
    href: recordText(source, ["href", "link"], "/dashboard/customer"),
  };
}

export default function CustomerNotificationsPage() {
  const router = useRouter();
  const notificationResource = usePlatformResource<PlatformItem>("notification");
  const [filter, setFilter] = useState<"all" | "unread" | Category>("all");
  const [showClearModal, setShowClearModal] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AppNotification | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const notifications = useMemo(
    () => (notificationResource.data ?? []).map(mapNotification),
    [notificationResource.data],
  );

  const showToast = (message: string) => {
    setToastMsg(message);
    setTimeout(() => setToastMsg(null), 3000);
  };

  const updateNotification = async (item: AppNotification, patch: Record<string, unknown>) => {
    const record = notificationResource.data?.find((entry) => entry.id === item.id);
    if (!record) return;
    await notificationResource.update(item.id, { ...recordData(record), ...patch });
  };

  const unreadCount = notifications.filter((item) => !item.read).length;

  const filtered = notifications.filter((item) => {
    if (filter === "unread") return !item.read;
    if (filter === "all") return true;
    return item.category === filter;
  });

  const handleMarkAllRead = async () => {
    setBusy(true);
    setActionError(null);
    try {
      await Promise.all(
        notifications
          .filter((item) => !item.read)
          .map((item) => updateNotification(item, { read: true, status: "Read" })),
      );
      showToast("All notifications marked as read.");
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Unable to update notifications");
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmClearAll = async () => {
    setBusy(true);
    setActionError(null);
    try {
      await Promise.all(notifications.map((item) => notificationResource.remove(item.id)));
      setShowClearModal(false);
      showToast("All notifications cleared.");
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Unable to clear notifications");
    } finally {
      setBusy(false);
    }
  };

  const handleOpenItem = async (item: AppNotification) => {
    try {
      if (!item.read) {
        await updateNotification(item, { read: true, status: "Read" });
      }
      router.push(item.href);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Unable to update notification");
    }
  };

  const handleToggleRead = async (item: AppNotification) => {
    setActionError(null);
    try {
      await updateNotification(item, {
        read: !item.read,
        status: item.read ? "Sent" : "Read",
      });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Unable to update notification");
    }
  };

  const handleConfirmDeleteOne = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    setActionError(null);
    try {
      await notificationResource.remove(deleteTarget.id);
      setDeleteTarget(null);
      showToast("Notification deleted.");
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Unable to delete notification");
    } finally {
      setBusy(false);
    }
  };

  const categoryColor = (category: Category) => {
    switch (category) {
      case "event":
        return "text-orange-600";
      case "payment":
        return "text-emerald-600";
      case "reward":
        return "text-purple-600";
      default:
        return "text-blue-600";
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-4 sm:space-y-5 pb-24 lg:pb-12">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-sm sm:text-base lg:text-lg font-extrabold text-slate-900 tracking-tight uppercase">
            Notifications
          </h1>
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
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-700 hover:border-orange-500 hover:text-orange-600 transition-colors cursor-pointer shadow-2xs disabled:opacity-50"
            >
              <CheckCheck className="w-3.5 h-3.5 text-orange-600" />
              <span>Mark All Read</span>
            </button>
          )}
          {notifications.length > 0 && (
            <button
              type="button"
              onClick={() => setShowClearModal(true)}
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-red-600 hover:bg-red-50 hover:border-red-200 transition-colors cursor-pointer shadow-2xs disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear All</span>
            </button>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 pb-0.5">
        {[
          { id: "all" as const, label: `All (${notifications.length})` },
          { id: "unread" as const, label: `Unread (${unreadCount})` },
          { id: "event" as const, label: "Events" },
          { id: "payment" as const, label: "Payments" },
          { id: "reward" as const, label: "Rewards" },
          { id: "system" as const, label: "System" },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`px-3.5 py-1.5 rounded-xl text-[11px] font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
              filter === tab.id
                ? "bg-orange-600 text-white shadow-xs"
                : "bg-white border border-slate-200/80 text-slate-600 hover:bg-slate-50"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {(notificationResource.error || actionError) && (
        <div className="rounded-xl border border-red-100 bg-white px-3.5 py-2.5 text-[11px] font-semibold text-red-600">
          {actionError || notificationResource.error}
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden divide-y divide-slate-100">
        {notificationResource.loading ? (
          <div className="p-10 text-center text-[11px] text-slate-500">Loading notifications...</div>
        ) : filtered.length === 0 ? (
          <div className="p-10 sm:p-14 text-center space-y-2">
            <div className="w-11 h-11 rounded-2xl bg-slate-50 text-slate-400 flex items-center justify-center mx-auto">
              <Bell className="w-5 h-5" />
            </div>
            <h3 className="text-xs sm:text-sm font-bold text-slate-900">No notifications</h3>
            <p className="text-[11px] text-slate-500 max-w-xs mx-auto">
              {filter === "all"
                ? "You have no notifications right now."
                : `No notifications match the "${filter}" filter.`}
            </p>
          </div>
        ) : (
          filtered.map((item) => (
            <div
              key={item.id}
              onClick={() => void handleOpenItem(item)}
              className={`p-3.5 sm:p-4 hover:bg-slate-50/70 transition-colors cursor-pointer space-y-1.5 ${
                !item.read ? "bg-orange-50/25" : ""
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider">
                <div className="flex items-center gap-1.5">
                  {!item.read && <span className="w-2 h-2 rounded-full bg-orange-600 shrink-0" />}
                  <span className={categoryColor(item.category)}>{item.category}</span>
                  <span className="text-slate-300">•</span>
                  <span className="text-slate-400">{item.createdAt}</span>
                </div>
                <span className={item.read ? "text-slate-400" : "text-orange-600 font-extrabold"}>
                  {item.read ? "Read" : "New"}
                </span>
              </div>

              <div>
                <h3 className="text-xs sm:text-sm font-bold text-slate-900 leading-snug">
                  {item.title}
                </h3>
                <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 leading-relaxed">
                  {item.message}
                </p>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1.5">
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-orange-600">
                  <span>View Details</span>
                  <ArrowRight className="w-3 h-3" />
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      void handleToggleRead(item);
                    }}
                    className="text-[11px] font-bold text-slate-500 hover:text-slate-900 px-2 py-1 rounded-lg hover:bg-slate-100 cursor-pointer"
                  >
                    {item.read ? "Mark Unread" : "Mark Read"}
                  </button>
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      setDeleteTarget(item);
                    }}
                    className="text-slate-400 hover:text-red-600 p-1 rounded-lg hover:bg-red-50 cursor-pointer"
                    aria-label="Delete notification"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {toastMsg && (
        <div className="fixed top-6 right-4 sm:right-8 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-xl shadow-lg text-xs font-bold flex items-center gap-2 max-w-sm">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      <Modal
        isOpen={showClearModal}
        onClose={() => setShowClearModal(false)}
        title="Clear All Notifications"
        maxWidth="md"
      >
        <p className="text-xs text-slate-600 leading-relaxed">
          Are you sure you want to clear all notifications from your inbox?
        </p>
        <div className="flex justify-end gap-2 pt-4 mt-4 border-t border-slate-100">
          <button
            type="button"
            onClick={() => setShowClearModal(false)}
            className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void handleConfirmClearAll()}
            disabled={busy}
            className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700 cursor-pointer disabled:opacity-50"
          >
            Clear
          </button>
        </div>
      </Modal>

      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Notification"
        maxWidth="md"
      >
        {deleteTarget && (
          <div className="space-y-4">
            <p className="text-xs text-slate-600 leading-relaxed">
              Are you sure you want to delete &quot;{deleteTarget.title}&quot;?
            </p>
            <div className="flex justify-end gap-2 pt-4 mt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDeleteOne()}
                disabled={busy}
                className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700 cursor-pointer disabled:opacity-50"
              >
                Delete
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
