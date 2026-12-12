import React, { useEffect, useMemo, useRef, useState } from "react";
import { Loader2, Search, Send, ArrowLeft, CheckCircle2 } from "lucide-react";
import { MessagesAPI } from "../../api/client";

const FILTERS = ["ALL", "OPEN", "UNREAD", "RESOLVED"];

function relativeTime(value, t) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  const seconds = Math.max(0, Math.floor((Date.now() - d.getTime()) / 1000));
  if (seconds < 60) return t("now", "ឥឡូវ");
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return t(`${minutes}m`, `${minutes}ន`);
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return t(`${hours}h`, `${hours}ម៉`);
  const days = Math.floor(hours / 24);
  return t(`${days}d`, `${days}ថ្ងៃ`);
}

export default function MessagesManager({ t }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("ALL");
  const [selectedId, setSelectedId] = useState(null);
  const [mobileChat, setMobileChat] = useState(false);
  const [conversation, setConversation] = useState(null);
  const [customer, setCustomer] = useState(null);
  const [messages, setMessages] = useState([]);
  const [body, setBody] = useState("");
  const [replyError, setReplyError] = useState("");
  const [sending, setSending] = useState(false);
  const lastId = useRef(0);
  const threadRef = useRef(null);

  const loadList = async (initial = false) => {
    try {
      const data = await MessagesAPI.conversations({ q: query, status: filter });
      setRows(data);
      setError("");
      if (initial && !selectedId && data.length) setSelectedId(data[0].id);
    } catch (e) {
      setError(e.message);
    }
  };

  useEffect(() => {
    loadList(true);
  }, []);

  useEffect(() => {
    const id = setTimeout(() => loadList(false), 200);
    return () => clearTimeout(id);
  }, [query, filter]);

  useEffect(() => {
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") loadList(false);
    }, 5000);
    return () => clearInterval(interval);
  }, [query, filter]);

  const loadConversation = async (initial = false) => {
    if (!selectedId) return;
    try {
      const data = await MessagesAPI.conversation(selectedId, initial ? 0 : lastId.current);
      setConversation(data.conversation);
      setCustomer(data.customer);
      if (data.messages?.length) {
        setMessages((cur) =>
          initial
            ? data.messages
            : [...cur, ...data.messages.filter((m) => !cur.some((x) => x.id === m.id))]
        );
        lastId.current = Math.max(lastId.current, ...data.messages.map((m) => m.id));
      } else if (initial) {
        setMessages([]);
      }
      setReplyError("");
    } catch (e) {
      setReplyError(e.message);
    }
  };

  useEffect(() => {
    if (!selectedId) return;
    lastId.current = 0;
    setMessages([]);
    setConversation(null);
    setCustomer(null);
    loadConversation(true);
  }, [selectedId]);

  useEffect(() => {
    const interval = setInterval(() => {
      if (document.visibilityState === "visible" && selectedId) loadConversation(false);
    }, 5000);
    return () => clearInterval(interval);
  }, [selectedId]);

  useEffect(() => {
    if (threadRef.current) threadRef.current.scrollTop = threadRef.current.scrollHeight;
  }, [messages]);

  const sendReply = async () => {
    const text = body.trim();
    if (!text) return setReplyError(t("Reply cannot be empty", "ការឆ្លើយតបមិនអាចទទេបានទេ"));
    if (text.length > 1000) return setReplyError(t("Reply cannot exceed 1000 characters", "ការឆ្លើយតបមិនអាចលើស 1000 តួអក្សរទេ"));
    setSending(true);
    setReplyError("");
    try {
      const data = await MessagesAPI.reply(selectedId, text);
      setMessages((cur) => [...cur, data.message]);
      lastId.current = Math.max(lastId.current, data.message.id);
      setBody("");
      setConversation((cur) => cur ? { ...cur, status: "OPEN" } : cur);
      loadList(false);
    } catch (e) {
      setReplyError(e.message);
    } finally {
      setSending(false);
    }
  };

  const changeStatus = async () => {
    if (!conversation) return;
    const next = conversation.status === "RESOLVED" ? "OPEN" : "RESOLVED";
    try {
      await MessagesAPI.setStatus(selectedId, next);
      setConversation((cur) => cur ? { ...cur, status: next } : cur);
      loadList(false);
    } catch (e) {
      setReplyError(e.message);
    }
  };

  const visibleRows = useMemo(() => rows || [], [rows]);

  if (!rows) {
    return (
      <div className="flex justify-center py-16">
        {error ? <p className="text-sm text-red-400">{error}</p> : <Loader2 className="animate-spin text-cyan-300" />}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {error && <p className="text-sm text-red-400">{error}</p>}
      <div className="grid gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
        <aside className={`${mobileChat ? "hidden lg:block" : "block"} cp-card-frame border border-cyan-400/20 bg-gray-950/95 p-3`}>
          <label className="relative block">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-cyan-300" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("Search customers…", "ស្វែងរកអតិថិជន…")}
              className="w-full bg-gray-900 border border-white/10 py-2 pl-9 pr-3 text-sm outline-none focus:border-cyan-300"
            />
          </label>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {FILTERS.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`cp-clip-xs border px-2.5 py-1.5 text-[10px] font-bold ${filter === f ? "border-cyan-300 bg-cyan-400/15 text-white" : "border-gray-700 bg-white/5 text-gray-400"}`}
              >
                {f === "ALL" ? t("All", "ទាំងអស់") : f === "OPEN" ? t("Open", "បើក") : f === "UNREAD" ? t("Unread", "មិនទាន់អាន") : t("Resolved", "បានបិទ")}
              </button>
            ))}
          </div>

          <div className="mt-3 max-h-[520px] space-y-2 overflow-y-auto pr-1">
            {visibleRows.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => { setSelectedId(r.id); setMobileChat(true); }}
                className={`w-full border p-3 text-left transition ${selectedId === r.id ? "border-cyan-300 bg-cyan-400/10" : "border-white/10 bg-white/[0.03] hover:border-cyan-400/50"}`}
              >
                <div className="flex items-start gap-3">
                  <span className="flex h-9 w-9 flex-none items-center justify-center border border-red-500/40 bg-red-600/15 font-bold text-red-300">
                    {(r.username || "?").slice(0, 1).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <b className="truncate text-sm">{r.username}</b>
                      {r.unread > 0 && <span className="flex h-5 min-w-5 items-center justify-center bg-red-600 px-1 text-[10px] font-bold text-white">{r.unread}</span>}
                    </div>
                    <p className="mt-1 truncate text-xs text-gray-400">{r.lastMessage || t("No messages", "មិនទាន់មានសារ")}</p>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <span className={`text-[9px] font-mono ${r.status === "OPEN" ? "text-green-400" : "text-gray-500"}`}>{r.status}</span>
                      <span className="text-[9px] text-gray-600">{relativeTime(r.lastMessageAt, t)}</span>
                    </div>
                  </div>
                </div>
              </button>
            ))}
            {visibleRows.length === 0 && (
              <p className="py-10 text-center text-xs text-gray-500">{t("No conversations.", "មិនមានការសន្ទនា។")}</p>
            )}
          </div>
        </aside>

        <section className={`${mobileChat ? "block" : "hidden lg:flex"} cp-card-frame min-h-[520px] flex-col border border-cyan-400/20 bg-gray-950/95`}>
          {!selectedId ? (
            <div className="flex flex-1 items-center justify-center text-sm text-gray-500">
              {t("Choose a customer conversation.", "ជ្រើសការសន្ទនាមួយ។")}
            </div>
          ) : (
            <>
              <header className="flex items-center justify-between border-b border-white/10 px-4 py-3">
                <div className="flex items-center gap-3">
                  <button type="button" className="lg:hidden" onClick={() => setMobileChat(false)} aria-label={t("Back", "ត្រឡប់")}>
                    <ArrowLeft size={18} />
                  </button>
                  <span className="flex h-10 w-10 items-center justify-center border border-cyan-400/40 bg-cyan-400/10 font-bold">
                    {(customer?.username || "?").slice(0, 1).toUpperCase()}
                  </span>
                  <div>
                    <b className="block text-sm">{customer?.username || t("Customer", "អតិថិជន")}</b>
                    <span className="text-[11px] text-gray-500">{customer?.email || ""}</span>
                  </div>
                </div>
                <button type="button" onClick={changeStatus} disabled={!conversation} className="cp-clip-xs border border-cyan-400/40 px-3 py-2 text-xs font-bold text-cyan-200">
                  <CheckCircle2 size={14} className="mr-1 inline" />
                  {conversation?.status === "RESOLVED" ? t("Reopen", "បើកម្តងទៀត") : t("Resolve", "បិទ")}
                </button>
              </header>

              {replyError && <p className="px-4 py-2 text-xs text-red-400">{replyError}</p>}
              <div ref={threadRef} aria-live="polite" className="flex-1 max-h-[420px] min-h-[300px] overflow-y-auto px-4 py-4">
                {messages.map((m) => (
                  <div key={m.id} className={`mb-3 flex ${m.senderRole === "MANAGER" ? "justify-end" : "justify-start"}`}>
                    <div className={`max-w-[82%] px-3 py-2 ${m.senderRole === "MANAGER" ? "border border-red-500/50 bg-red-600/15" : "border border-cyan-400/40 bg-cyan-400/10"}`}>
                      <p className="whitespace-pre-wrap break-words text-sm">{m.body}</p>
                      <p className="mt-1 text-right font-mono text-[9px] text-gray-500">
                        {m.createdAt ? new Date(m.createdAt).toLocaleString() : ""}
                      </p>
                    </div>
                  </div>
                ))}
                {messages.length === 0 && (
                  <p className="py-12 text-center text-xs text-gray-500">{t("No messages yet.", "មិនទាន់មានសារទេ។")}</p>
                )}
              </div>

              <div className="border-t border-white/10 p-4">
                <textarea
                  rows={3}
                  maxLength={1000}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      sendReply();
                    }
                  }}
                  placeholder={t("Write a reply...", "សរសេរការឆ្លើយតប...")}
                  className="w-full resize-none border border-white/10 bg-gray-900 px-3 py-2 text-sm outline-none focus:border-cyan-300"
                />
                <div className="mt-2 flex items-center justify-between">
                  <span className="font-mono text-[10px] text-gray-500">{body.length}/1000</span>
                  <button type="button" onClick={sendReply} disabled={sending} className="cp-btn cp-btn-red">
                    <span className="cp-btn-face bg-red-600 px-4 py-2 text-sm text-white">
                      {sending ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} className="mr-1 inline" />}
                      {t("Reply", "ឆ្លើយតប")}
                    </span>
                  </button>
                </div>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
