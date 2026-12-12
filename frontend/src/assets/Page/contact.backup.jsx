// src/assets/Page/contact.jsx
import React, { useState } from "react";
import { Mail, Phone, MapPin, Clock, Send, Check, ArrowUpRight } from "lucide-react";
import { FaFacebookF, FaTwitter, FaInstagram, FaYoutube } from "react-icons/fa";
import { useLanguage } from "../../context/LanguageContext";
import CyberBackground from "./CyberBackground";

/* ============ EDIT ME: replace these sample details with your real ones ============ */
const EMAIL = "contact@cyberpunkcinema.com";
const PHONE = "+855 12 345 678";
const HOURS = "09:00 – 23:00";
const MAP = "https://www.google.com/maps/search/?api=1&query=Phnom+Penh+Cambodia";
const SOCIALS = [
  { label: "Facebook", icon: FaFacebookF, href: "#" },
  { label: "Instagram", icon: FaInstagram, href: "#" },
  { label: "Twitter", icon: FaTwitter, href: "#" },
  { label: "YouTube", icon: FaYoutube, href: "#" },
];
/* =================================================================================== */

const MAX_MESSAGE = 1000;

/* one labelled input with a neon focus border */
function Field({ label, children }) {
  return (
    <label className="block">
      <span className="mb-2 block font-mono text-[11px] tracking-[0.25em] text-cyan-300">{label}</span>
      <div className="cp-clip-xs bg-white/20 p-[1px] transition focus-within:bg-gradient-to-r focus-within:from-cyan-400 focus-within:to-red-600">
        {children}
      </div>
    </label>
  );
}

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

function Contact() {
  const { t } = useLanguage();
  const [form, setForm] = useState({ name: "", email: "", message: "" });
  const [sent, setSent] = useState(false);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  // There is no inbox on the server yet, so the message opens in the visitor's own email app.
  const submit = (e) => {
    e.preventDefault();
    const subject = encodeURIComponent(`CyberpunkCinema message from ${form.name}`);
    const body = encodeURIComponent(`${form.message}\n\n— ${form.name} (${form.email})`);
    setSent(true);
    window.location.href = `mailto:${EMAIL}?subject=${subject}&body=${body}`;
  };

  const reset = () => {
    setForm({ name: "", email: "", message: "" });
    setSent(false);
  };

  return (
    <section className="relative isolate min-h-screen bg-black pb-20 pt-40 text-white md:pt-56">
      <CyberBackground />

      <div className="relative mx-auto max-w-[1340px] px-4 sm:px-6">
        {/* heading */}
        <div className="mb-12">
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

                {sent ? (
                  <div className="relative py-10 text-center">
                    <span className="mx-auto mb-5 flex h-14 w-14 items-center justify-center border border-green-400/50 bg-green-500/15 text-green-400">
                      <Check size={28} />
                    </span>
                    <p className="font-mono text-[11px] tracking-[0.3em] text-cyan-300">
                      {"// "}
                      {t("MESSAGE READY", "សារត្រៀមរួចរាល់")}
                    </p>
                    <h2 className="mt-2 text-2xl font-extrabold">
                      {t("Your email app is opening", "កម្មវិធីអ៊ីមែលរបស់អ្នកកំពុងបើក")}
                    </h2>
                    <p className="mx-auto mt-3 max-w-md text-sm text-gray-400">
                      {t(
                        "Press send in your email app to finish. Nothing has been sent yet.",
                        "សូមចុចផ្ញើនៅក្នុងកម្មវិធីអ៊ីមែលរបស់អ្នកដើម្បីបញ្ចប់។ មិនទាន់មានអ្វីត្រូវបានផ្ញើនៅឡើយទេ។"
                      )}
                    </p>
                    <button onClick={reset} className="cp-btn cp-btn-cyan mt-7">
                      <span className="cp-btn-face bg-cyan-400/15 text-sm text-cyan-200 shadow-[inset_0_0_0_1px_rgba(0,240,255,0.7)]">
                        {t("Write another message", "សរសេរសារថ្មី")}
                      </span>
                    </button>
                  </div>
                ) : (
                  <form onSubmit={submit} className="relative space-y-6">
                    <Field label={t("YOUR NAME", "ឈ្មោះរបស់អ្នក")}>
                      <input
                        type="text"
                        required
                        value={form.name}
                        onChange={set("name")}
                        placeholder={t("Enter your name", "បញ្ចូលឈ្មោះរបស់អ្នក")}
                        className={inputClass}
                      />
                    </Field>

                    <Field label={t("EMAIL ADDRESS", "អាសយដ្ឋានអ៊ីមែល")}>
                      <input
                        type="email"
                        required
                        value={form.email}
                        onChange={set("email")}
                        placeholder={t("Enter your email", "បញ្ចូលអ៊ីមែលរបស់អ្នក")}
                        className={inputClass}
                      />
                    </Field>

                    <div>
                      <Field label={t("MESSAGE", "សារ")}>
                        <textarea
                          required
                          rows={6}
                          maxLength={MAX_MESSAGE}
                          value={form.message}
                          onChange={set("message")}
                          placeholder={t("Write your message...", "សរសេរសាររបស់អ្នក...")}
                          className={`${inputClass} resize-none`}
                        />
                      </Field>
                      <p className="mt-2 text-right font-mono text-[11px] tracking-widest text-gray-500">
                        {form.message.length}/{MAX_MESSAGE}
                      </p>
                    </div>

                    <button type="submit" className="cp-btn cp-btn-red">
                      <span className="cp-btn-face bg-red-600 text-sm text-white">
                        <Send size={16} className="cp-ico" /> {t("Send Message", "ផ្ញើសារ")}
                      </span>
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>

          {/* ---------- details ---------- */}
          <div className="space-y-5">
            <h2 className="flex items-center gap-3 text-xl font-extrabold sm:text-2xl">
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