// src/assets/Page/contact.jsx
import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Mail, Phone, MapPin, Clock, Send, ArrowUpRight, Loader2 } from "lucide-react";
import { FaFacebookF, FaTiktok, FaInstagram, FaYoutube } from "react-icons/fa";
import { useLanguage } from "../../context/LanguageContext";
import { useAuth } from "../../context/AuthContext";
import { MessagesAPI } from "../../api/client";
import CyberBackground from "./CyberBackground";

/* ============ EDIT ME: replace these sample details with your real ones ============ */
const EMAIL = "contact@cyberpunkcinema.com";
const PHONE = "0883128204";
const HOURS = "09:00 – 23:00";
const MAP = "https://www.google.com/maps/search/?api=1&query=Phnom+Penh+Cambodia";
const SOCIALS = [
  { label: "Facebook", icon: FaFacebookF, href: "https://web.facebook.com/arthur.boyle.74742" },
  { label: "Instagram", icon: FaInstagram, href: "#" },
  { label: "TikTok", icon: FaTiktok, href: "https://www.tiktok.com/@ishidauryu23" },
  { label: "YouTube", icon: FaYoutube, href: "https://www.youtube.com/@Akuma551" },
];
/* =================================================================================== */

const inputClass =
  "cp-clip-xs block w-full bg-gray-950 px-4 py-3 text-white placeholder-gray-500 outline-none";

/* one contact detail card */
function InfoCard({ icon: Icon, label, value, href }) {
  const body = (
    <div className="cp-clip-sm cp-card-frame p-[1.5px]">
      <div className="cp-clip-sm flex items-center gap-4 bg-gray-950 px-5 py-4">
        <span className="flex h-11 w-11 flex-none items-center justify-center border border-red-500/40 bg-red-600/15 text-red-400">
          <Icon size={20} />
        </span>
        <div className="min-w-0">
          <p className="font-mono text-[10px] tracking-[0.3em] text-cyan-300/80">{label}</p>
          <p className="truncate text-sm font-bold transition group-hover:text-cyan-300 sm:text-base">{value}</p>
        </div>
        {href && <ArrowUpRight size={18} className="ml-auto flex-none text-gray-500 transition group-hover:text-cyan-300" />}
      </div>
    </div>
  );
  return href ? (
    <a href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noreferrer" className="cp-card group block">
      {body}
    </a>
  ) : (
    <div className="cp-card group">{body}</div>
  );
}

function CustomerChat({ t }) {
  const [conversation, setConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const lastId = useRef(0);
  const threadRef = useRef(null);

  const refresh = async (initial = false) => {
    try {
      const data = await MessagesAPI.mine(initial ? 0 : lastId.current);
      setConversation(data.conversation);
      if (data.messages?.length) {
        setMessages((cur) =>
          initial
            ? data.messages
            : [...cur, ...data.messages.filter((m) => !cur.some((x) => x.id === m.id))]
        );
        lastId.current = Math.max(lastId.current, ...data.messages.map((m) => m.id));
      }
      setError("");
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refresh(true);
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") refresh(false);
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (threadRef.current) threadRef.current.scrollTop = threadRef.current.scrollHeight;
  }, [messages]);

  const send = async () => {
    const text = body.trim();
    if (!text) return setError(t("Message cannot be empty", "សារមិនអាចទទេបានទេ"));
    if (text.length > 1000) return setError(t("Message cannot exceed 1000 characters", "សារមិនអាចលើស 1000 តួអក្សរទេ"));
    setSending(true);
    setError("");
    try {
      const data = await MessagesAPI.send(text);
      setMessages((cur) => [...cur, data.message]);
      lastId.current = Math.max(lastId.current, data.message.id);
      setBody("");
      await refresh(false);
    } catch (e) {
      setError(e.message);
    } finally {
      setSending(false);
    }
  };

  const time = (value) => {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? "" : d.toLocaleString();
  };

  if (loading) return (
    <div className="relative flex justify-center py-10">
      <Loader2 className="animate-spin text-cyan-300" />
    </div>
  );

  return (
    <div className="relative">
      <p className="mb-3 font-mono text-[11px] tracking-[0.25em] text-cyan-300">{"// "}{t("CINEMA CHAT", "ជជែកជាមួយរោងកុន")}</p>
      {conversation?.status === "RESOLVED" && (
        <p className="mb-3 border border-yellow-300/30 bg-yellow-300/10 px-3 py-2 text-xs text-yellow-100">
          {t("This conversation was marked resolved; sending a message reopens it.", "ការសន្ទនានេះត្រូវបានបិទ ហើយការផ្ញើសារថ្មីនឹងបើកវាម្តងទៀត។")}
        </p>
      )}
      {error && <p className="mb-3 text-sm text-red-400" role="alert">{error}</p>}
      <div ref={threadRef} aria-live="polite" className="max-h-[360px] min-h-[220px] overflow-y-auto border border-white/10 bg-black/30 p-3">
        {messages.length === 0 ? (
          <div className="flex min-h-[200px] items-center justify-center text-center">
            <div>
              <p className="text-lg font-bold">{t("Say hello", "និយាយសួស្តី")}</p>
              <p className="mt-2 text-xs text-gray-500">{t("Start a conversation with the cinema.", "ចាប់ផ្តើមសន្ទនាជាមួយរោងកុន។")}</p>
            </div>
          </div>
        ) : messages.map((m) => (
          <div key={m.id} className={`mb-3 flex ${m.senderRole === "CUSTOMER" ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[82%] px-3 py-2 ${m.senderRole === "CUSTOMER" ? "border border-red-500/50 bg-red-600/15" : "border border-cyan-400/40 bg-cyan-400/10"}`}>
              <p className="whitespace-pre-wrap break-words text-sm">{m.body}</p>
              <p className="mt-1 text-right font-mono text-[9px] text-gray-500">{time(m.createdAt)}</p>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-4">
        <textarea
          rows={4}
          maxLength={1000}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
          placeholder={t("Write a message...", "សរសេរសារ...")}
          className={`${inputClass} resize-none`}
        />
        <div className="mt-2 flex items-center justify-between">
          <span className="font-mono text-[10px] text-gray-500">{body.length}/1000</span>
          <button type="button" onClick={send} disabled={sending} className="cp-btn cp-btn-red">
            <span className="cp-btn-face bg-red-600 text-sm text-white">
              {sending ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} className="cp-ico" />}
              {t("Send", "ផ្ញើ")}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}

function Contact() {
  const { t } = useLanguage();
  const { user, isManager } = useAuth();

  return (
    <section className="relative isolate min-h-screen bg-black pb-20 pt-40 text-white md:pt-56">
      <CyberBackground />

      <div className="relative mx-auto max-w-[1340px] px-4 sm:px-6">
        {/* heading */}
        <div className="on-white mb-12">
          <p className="mb-3 flex items-center gap-2 font-mono text-[11px] tracking-[0.3em] text-cyan-300">
            <span className="cp-blink h-2 w-2 bg-red-500" />
            {"// "}
            {t("CONTACT", "ទំនាក់ទំនង")}
          </p>
          <h1 className="cp-glitch-hover inline-block text-3xl font-extrabold sm:text-5xl">
            {t("Contact Us", "ទាក់ទងយើង")}
          </h1>
          <div className="mt-3 h-[3px] w-24 bg-gradient-to-r from-cyan-400 to-red-600 shadow-[0_0_10px_rgba(255,0,60,0.8)]" />
          <p className="mt-4 max-w-2xl text-gray-400">
            {t(
              "Have a question, suggestion, or want to collaborate with us? Fill out the form below and we'll get back to you as soon as possible.",
              "តើអ្នកមានសំណួរ ដំបូន្មាន ឬចង់សហការជាមួយយើងទេ? បំពេញទម្រង់ខាងក្រោម ហើយយើងនឹងឆ្លើយតបអ្នកឱ្យបានឆាប់តាមដែលអាចធ្វើបាន។"
            )}
          </p>
        </div>

        <div className="grid items-start gap-8 lg:grid-cols-[1.35fr_1fr] lg:gap-10">
          {/* ---------- form panel ---------- */}
          <div className="cp-glow">
            <div className="cp-clip cp-frame p-[1.5px]">
              <div className="cp-clip relative overflow-hidden bg-gray-950/95 p-6 sm:p-10">
                <div className="cp-scan pointer-events-none absolute inset-0 opacity-40" />
                {!user ? (
                  <div className="relative py-10 text-center">
                    <p className="font-mono text-[11px] tracking-[0.25em] text-cyan-300">{"// "}{t("LOGIN REQUIRED", "តម្រូវឲ្យចូលប្រើ")}</p>
                    <h2 className="mt-3 text-2xl font-extrabold">{t("Log in to message us", "ចូលគណនីដើម្បីផ្ញើសារមកយើង")}</h2>
                    <p className="mx-auto mt-3 max-w-md text-sm text-gray-400">
                      {t("Sign in to start a private conversation with the cinema.", "ចូលប្រើដើម្បីចាប់ផ្តើមសន្ទនាឯកជនជាមួយរោងកុន។")}
                    </p>
                    <div className="mt-7 flex flex-wrap justify-center gap-4">
                      <Link to="/Login" className="cp-btn cp-btn-red">
                        <span className="cp-btn-face bg-red-600 text-sm text-white">{t("Log in", "ចូលគណនី")}</span>
                      </Link>
                      <Link to="/Login" className="cp-btn cp-btn-cyan">
                        <span className="cp-btn-face bg-cyan-400/15 text-sm text-cyan-200">{t("Register", "ចុះឈ្មោះ")}</span>
                      </Link>
                    </div>
                  </div>
                ) : isManager ? (
                  <div className="relative py-10 text-center">
                    <p className="font-mono text-[11px] tracking-[0.25em] text-cyan-300">{"// "}{t("MANAGER ACCOUNT", "គណនីអ្នកគ្រប់គ្រង")}</p>
                    <h2 className="mt-3 text-2xl font-extrabold">{t("Managers reply from Messages", "អ្នកគ្រប់គ្រងឆ្លើយតបនៅផ្ទាំងសារ")}</h2>
                    <Link to="/manager" className="cp-btn cp-btn-red mt-7">
                      <span className="cp-btn-face bg-red-600 text-sm text-white">{t("Open Manager Messages", "បើកផ្ទាំងសារអ្នកគ្រប់គ្រង")}</span>
                    </Link>
                  </div>
                ) : (
                  <CustomerChat t={t} />
                )}
              </div>
            </div>
          </div>

          {/* ---------- details ---------- */}
          <div className="space-y-5">
            <h2 className="on-white flex items-center gap-3 text-xl font-extrabold sm:text-2xl">
              <span className="h-5 w-1 bg-red-600 shadow-[0_0_10px_rgba(255,0,60,0.9)]" />
              {t("Get in Touch", "ទាក់ទងមកយើង")}
            </h2>

            <InfoCard icon={Mail} label={t("EMAIL", "អ៊ីមែល")} value={EMAIL} href={`mailto:${EMAIL}`} />
            <InfoCard icon={Phone} label={t("PHONE", "ទូរស័ព្ទ")} value={PHONE} href={`tel:${PHONE.replace(/\s/g, "")}`} />
            <InfoCard
              icon={MapPin}
              label={t("ADDRESS", "អាសយដ្ឋាន")}
              value={t("Phnom Penh, Cambodia", "ភ្នំពេញ, កម្ពុជា")}
              href={MAP}
            />
            <InfoCard icon={Clock} label={t("OPENING HOURS", "ម៉ោងបើក")} value={HOURS} />

            {/* socials */}
            <div className="cp-clip-sm bg-gradient-to-r from-cyan-400/30 via-red-600/40 to-yellow-300/30 p-[1.5px]">
              <div className="cp-clip-sm bg-gray-950 px-5 py-5">
                <p className="mb-4 font-mono text-[11px] tracking-[0.3em] text-cyan-300">
                  {"// "}
                  {t("FOLLOW US", "តាមដានយើង")}
                </p>
                <div className="flex gap-3">
                  {SOCIALS.map(({ label, icon: Icon, href }) => (
                    <a
                      key={label}
                      href={href}
                      aria-label={label}
                      target="_blank"
                      rel="noreferrer"
                      className="cp-clip-xs flex h-11 w-11 items-center justify-center bg-white/10 text-lg text-white transition hover:bg-red-600 hover:shadow-[0_0_16px_rgba(255,0,60,0.7)] active:scale-90"
                    >
                      <Icon />
                    </a>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default Contact;