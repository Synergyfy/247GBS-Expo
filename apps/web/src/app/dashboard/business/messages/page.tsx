"use client";

import React, { useState } from "react";
import { Send, ArrowLeft, MessageSquare } from "lucide-react";
import { api } from "@/lib/api";
import { useApiResource } from "@/lib/useApiResource";
import ResourceState, { recordText } from "../_components/resource-state";

interface ChatThread {
    id: string;
    user: { id: string; name?: string; email?: string };
    latestMessage: string | null;
    updatedAt: string;
    unread: boolean;
}

interface ChatMessage {
    id: string;
    senderId: string;
    content: string;
    createdAt: string;
}

interface ThreadDetail {
    id: string;
    user: { id: string; name?: string; email?: string };
    messages: ChatMessage[];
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

export default function BusinessMessagesPage() {
    const threadsResource = useApiResource<ChatThread[]>("/dashboard/business/messages/threads");
    const [mobileView, setMobileView] = useState<"list" | "chat">("list");
    const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
    const [inputText, setInputText] = useState("");
    const [actionError, setActionError] = useState<string | null>(null);
    const [isSaving, setIsSaving] = useState(false);
    const threads = threadsResource.data ?? [];
    const effectiveThreadId = activeThreadId && threads.some((thread) => thread.id === activeThreadId)
        ? activeThreadId
        : (threads[0]?.id ?? null);
    const threadResource = useApiResource<ThreadDetail>(
        effectiveThreadId ? `/dashboard/business/messages/threads/${encodeURIComponent(effectiveThreadId)}` : null,
        effectiveThreadId ?? undefined,
    );

    const activeThread = threads.find((thread) => thread.id === effectiveThreadId) || null;
    const messages = threadResource.data?.messages ?? [];

    const handleSendMessage = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!inputText.trim() || !activeThread) return;

        setIsSaving(true);
        setActionError(null);
        try {
            await api.post("/dashboard/business/messages/send", {
                targetUserId: activeThread.user.id,
                content: inputText.trim(),
            });
            await Promise.all([threadResource.reload(), threadsResource.reload()]);
            setInputText("");
        } catch (err) {
            setActionError(err instanceof Error ? err.message : "Unable to send message");
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="space-y-4 pb-12">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-slate-200/80">
                <div>
                    <h1 className="text-sm sm:text-base lg:text-lg font-extrabold text-slate-900 tracking-tight uppercase">
                        Live Booth Chat &amp; Concierge
                    </h1>
                    <p className="text-[11px] sm:text-xs text-slate-500 font-medium mt-0.5">
                        Real-time visitor inquiries from your booth.
                    </p>
                </div>
                <button
                    type="button"
                    onClick={() => void threadsResource.reload()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 text-slate-700 rounded-lg text-[11px] font-bold uppercase tracking-wider hover:bg-slate-50 transition-all self-start sm:self-auto whitespace-nowrap shrink-0"
                >
                    Refresh
                </button>
            </div>

            {(threadsResource.error || threadResource.error || actionError) && (
                <div className="bg-white rounded-xl border border-red-100 px-4 py-3 text-xs font-medium text-red-600">
                    {actionError || threadsResource.error || threadResource.error}
                </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 bg-white rounded-xl border border-slate-200/80 shadow-sm overflow-hidden min-h-[460px]">
                <div
                    className={`lg:col-span-5 border-b lg:border-b-0 lg:border-r border-slate-100 divide-y divide-slate-100 ${
                        mobileView === "chat" ? "hidden lg:block" : "block"
                    }`}
                >
                    <div className="p-3 bg-slate-50/70 flex items-center justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                            Visitor Conversations ({threads.length})
                        </span>
                        <MessageSquare className="w-3.5 h-3.5 text-slate-400" />
                    </div>
                    <ResourceState
                        loading={threadsResource.loading}
                        error={threadsResource.error}
                        empty={threads.length === 0}
                        emptyText="No conversations recorded"
                    >
                        {threads.map((thread) => (
                            <button
                                key={thread.id}
                                onClick={() => {
                                    setActiveThreadId(thread.id);
                                    setMobileView("chat");
                                }}
                                className={`w-full text-left p-3.5 hover:bg-slate-50 transition-colors space-y-1 ${
                                    thread.id === effectiveThreadId ? "bg-orange-50/50" : ""
                                }`}
                            >
                                <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider">
                                    <span className="text-orange-600 truncate">{recordText(thread.user ?? {}, ["email"], "Visitor")}</span>
                                    <span className={thread.unread ? "text-emerald-600" : "text-slate-400"}>
                                        {thread.unread ? "New" : formatTime(thread.updatedAt)}
                                    </span>
                                </div>
                                <p className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                                    {recordText(thread.user ?? {}, ["name"], "Unnamed visitor")}
                                </p>
                                <p className="text-[11px] text-slate-500 truncate">{thread.latestMessage || "No messages"}</p>
                            </button>
                        ))}
                    </ResourceState>
                </div>

                <div
                    className={`lg:col-span-7 flex flex-col justify-between ${
                        mobileView === "list" ? "hidden lg:flex" : "flex"
                    }`}
                >
                    {!activeThread ? (
                        <div className="flex-1 flex items-center justify-center p-8 text-center">
                            <div className="space-y-1.5">
                                <MessageSquare className="w-8 h-8 text-slate-300 mx-auto" />
                                <p className="text-xs sm:text-sm font-bold text-slate-700">No conversation selected</p>
                                <p className="text-[11px] text-slate-500">No messages recorded</p>
                            </div>
                        </div>
                    ) : (
                        <>
                            <div className="p-3.5 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50/50">
                                <div className="min-w-0">
                                    <button
                                        onClick={() => setMobileView("list")}
                                        className="lg:hidden inline-flex items-center gap-1 text-[11px] font-bold text-orange-600 uppercase tracking-wider mb-1"
                                    >
                                        <ArrowLeft className="w-3.5 h-3.5" /> Inbox
                                    </button>
                                    <p className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
                                        {recordText(activeThread.user ?? {}, ["name"], "Visitor")}
                                    </p>
                                    <p className="text-[11px] text-slate-500 truncate">
                                        {recordText(activeThread.user ?? {}, ["email"], "")}
                                    </p>
                                </div>
                            </div>

                            <div className="p-4 space-y-3 overflow-y-auto max-h-[320px]">
                                <ResourceState loading={threadResource.loading} error={threadResource.error} empty={messages.length === 0} emptyText="No messages recorded">
                                    {messages.map((message) => {
                                        const visitor = message.senderId === activeThread.user.id;
                                        return (
                                            <div key={message.id} className={`flex flex-col ${visitor ? "items-start" : "items-end"}`}>
                                                <div
                                                    className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-xs ${
                                                        visitor ? "bg-slate-100 text-slate-900" : "bg-orange-600 text-white"
                                                    }`}
                                                >
                                                    <p className="leading-relaxed">{message.content}</p>
                                                </div>
                                                <span className="text-[10px] text-slate-400 mt-1">{formatTime(message.createdAt)}</span>
                                            </div>
                                        );
                                    })}
                                </ResourceState>
                            </div>

                            <form onSubmit={handleSendMessage} className="p-3 border-t border-slate-100 flex items-center gap-2 bg-white">
                                <input
                                    type="text"
                                    value={inputText}
                                    onChange={(e) => setInputText(e.target.value)}
                                    placeholder="Reply to visitor..."
                                    className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-orange-500"
                                />
                                <button
                                    type="submit"
                                    disabled={isSaving}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-orange-600 text-white rounded-lg text-xs font-bold uppercase tracking-wider hover:bg-orange-700 disabled:opacity-60 shrink-0"
                                >
                                    <Send className="w-3.5 h-3.5" /> {isSaving ? "Sending..." : "Send"}
                                </button>
                            </form>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}
