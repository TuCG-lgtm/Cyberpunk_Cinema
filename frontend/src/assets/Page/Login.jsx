import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import "@fortawesome/fontawesome-free/css/all.min.css";
import { useLanguage } from "../../context/LanguageContext";
import { useAuth } from "../../context/AuthContext";
import { AuthAPI } from "../../api/client";
import CyberBackground from "./CyberBackground";
import {
  FIREBASE_ON,
  sendFirebaseCode,
  confirmFirebaseCode,
  firebaseMessage,
  prepareGoogle,
  signInWithGoogle,
} from "../../firebase";

const HERO =
  "https://i.pinimg.com/1200x/f2/29/a2/f229a2bc3d6d129df681a33c475a9c3e.jpg";

const cut = (n) =>
  `polygon(0 0, calc(100% - ${n}px) 0, 100% ${n}px, 100% 100%, ${n}px 100%, 0 calc(100% - ${n}px))`;

// Angular "cut-corner" box with a 1px neon border (border = outer background).
function Cut({ n = 12, border = "bg-[#05d9e8]/35", focus = true, className = "", children }) {
  return (
    <div
      className={`group p-px transition-colors ${border} ${
        focus ? "focus-within:bg-[#05d9e8]" : ""
      } ${className}`}
      style={{ clipPath: cut(n) }}
    >
      <div className="bg-[#07050f]" style={{ clipPath: cut(n) }}>
        {children}
      </div>
    </div>
  );
}

const inputCls =
  "flex-1 min-w-0 bg-transparent text-sm text-white placeholder-white/25 focus:outline-none tracking-wide";

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.25em] text-[#05d9e8]">
        {label}
      </span>
      <Cut>
        <div className="flex h-12 items-center gap-3 px-4">{children}</div>
      </Cut>
    </label>
  );
}

function Login() {
  const { t } = useLanguage();
  const { login, verifyOtp, verifyFirebase, loginGoogle } = useAuth();
  const confirmation = useRef(null);
  const navigate = useNavigate();

  const [mode, setMode] = useState("login"); // 'login' | 'signup'
  const [method, setMethod] = useState("phone"); // 'username' | 'phone'
  const [step, setStep] = useState("form"); // 'form' | 'code'
  const [form, setForm] = useState({
    username: "",
    phone: "",
    identifier: "",
    password: "",
    code: "",
  });
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");
  const [noAccount, setNoAccount] = useState(false);
  const [devCode, setDevCode] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [busy, setBusy] = useState(false);

  const usePhone = mode === "signup" || method === "phone";
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const reset = (m, me) => {
    if (m) setMode(m);
    if (me) setMethod(me);
    setNoAccount(false);
    setStep("form");
    setError("");
    setDevCode("");
    setForm((f) => ({ ...f, code: "" }));
  };

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setTimeout(() => setCooldown(cooldown - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  const done = (user) => navigate(user.role === "MANAGER" ? "/manager" : "/");

  useEffect(prepareGoogle, []);

  const google = async () => {
    setError("");
    setNoAccount(false);
    setBusy(true);
    try {
      const idToken = await signInWithGoogle();
      if (idToken) done(await loginGoogle(idToken));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const sendCode = async () => {
    if (FIREBASE_ON) {
      // 1) server checks the account state, 2) Firebase texts the code
      await AuthAPI.phoneCheck({
        phone: form.phone,
        purpose: mode,
        username: form.username,
      });
      try {
        confirmation.current = await sendFirebaseCode(form.phone);
      } catch (e) {
        throw new Error(firebaseMessage(e));
      }
      setDevCode("");
      setCooldown(30);
      setStep("code");
      return;
    }
    const res = await AuthAPI.otpRequest({
      phone: form.phone,
      purpose: mode,
      username: form.username,
    });
    setDevCode(res.devCode || "");
    setCooldown(30);
    setStep("code");
  };

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setNoAccount(false);
    setBusy(true);
    try {
      if (!usePhone) {
        done(await login(form.identifier, form.password));
      } else if (step === "form") {
        await sendCode();
      } else {
        if (FIREBASE_ON) {
          let idToken;
          try {
            idToken = await confirmFirebaseCode(confirmation.current, form.code);
          } catch (e) {
            throw new Error(firebaseMessage(e));
          }
          done(
            await verifyFirebase({ idToken, purpose: mode, username: form.username })
          );
        } else {
          done(await verifyOtp({ phone: form.phone, code: form.code }));
        }
      }
    } catch (err) {
      if (err.code === "NO_ACCOUNT") setNoAccount(true);
      else setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    setError("");
    try {
      await sendCode();
    } catch (err) {
      setError(err.message);
    }
  };

  const submitLabel = !usePhone
    ? t("Log In", "ចូលគណនី")
    : step === "form"
    ? t("Send Code", "ផ្ញើលេខកូដ")
    : mode === "signup"
    ? t("Create Account", "បង្កើតគណនី")
    : t("Verify & Log In", "បញ្ជាក់ & ចូល");

  return (
    <div className="relative isolate min-h-screen flex items-center justify-center overflow-hidden bg-black px-3 pt-24 pb-16 sm:px-6 md:pt-40 text-white">
      <CyberBackground />
      <div id="recaptcha-container" />

      {/* card: gradient neon border + cut corners */}
      <div
        className="relative w-full max-w-5xl p-[2px] bg-gradient-to-br from-[#05d9e8] to-[#e11d2e]"
        style={{ clipPath: cut(28) }}
      >
        <div
          className="bg-[#07050f]/90 md:grid md:grid-cols-2"
          style={{ clipPath: cut(28) }}
        >
          {/* Image panel */}
          <div className="login-art relative hidden md:block bg-black">
            <img
              src={HERO}
              alt="Samurai"
              className="absolute inset-0 h-full w-full object-contain"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-black/80 via-transparent to-transparent" />
            <div className="absolute top-0 left-0 right-0 p-8">
              <p className="text-[11px] font-bold tracking-[0.4em] text-[#05d9e8]">
                // CYBERPUNK CINEMA
              </p>
              <p className="mt-2 text-lg font-semibold leading-snug text-white/90">
                {t(
                  "Pick your seat. Own the night.",
                  "ជ្រើសរើសកៅអីរបស់អ្នក។ ទទួលបានរាត្រីអស្ចារ្យ។"
                )}
              </p>
            </div>
            <div className="absolute bottom-4 left-8 flex items-center gap-2 text-[10px] tracking-[0.3em] text-[#e11d2e]">
              <span className="h-2 w-2 bg-[#e11d2e]" /> SYSTEM ONLINE
            </div>
          </div>

          {/* Form panel */}
          <div className="flex flex-col justify-center px-6 py-10 sm:px-10 md:px-12">
            <div className="flex items-end gap-5">
              {[
                ["login", t("Log In", "ចូលគណនី")],
                ["signup", t("Sign Up", "ចុះឈ្មោះ")],
              ].map(([m, label], i) => (
                <React.Fragment key={m}>
                  {i > 0 && <span className="mb-2 h-7 w-px bg-white/20" />}
                  <button
                    type="button"
                    onClick={() => reset(m)}
                    className={`relative pb-3 text-2xl sm:text-3xl font-black uppercase tracking-wider outline-none transition focus-visible:text-[#05d9e8] ${
                      mode === m
                        ? "text-white [text-shadow:0_0_14px_rgba(225,29,46,0.9),2px_0_#05d9e8]"
                        : "text-white/30 hover:text-white/60"
                    }`}
                  >
                    {label}
                    {mode === m && (
                      <span className="absolute left-0 bottom-0 h-[3px] w-full bg-gradient-to-r from-[#e11d2e] to-transparent" />
                    )}
                  </button>
                </React.Fragment>
              ))}
            </div>

            <p className="mt-5 text-xs text-white/70 tracking-wide">
              {step === "code"
                ? t(
                    `Enter the 6-digit code sent to +855 ${form.phone}`,
                    `បញ្ចូលលេខកូដ ៦ ខ្ទង់ដែលបានផ្ញើទៅ +855 ${form.phone}`
                  )
                : mode === "login"
                ? t(
                    "Log in with your phone number or username",
                    "ចូលដោយលេខទូរស័ព្ទ ឬឈ្មោះអ្នកប្រើប្រាស់"
                  )
                : t(
                    "Create an account with your phone number",
                    "បង្កើតគណនីដោយប្រើលេខទូរស័ព្ទរបស់អ្នក"
                  )}
            </p>

            <form onSubmit={submit} autoComplete="off" className="mt-5 space-y-4">
              {mode === "login" && step === "form" && (
                <Cut n={10} focus={false} border="bg-white/10">
                  <div className="flex p-1 gap-1">
                    {[
                      ["username", t("Username", "ឈ្មោះអ្នកប្រើ")],
                      ["phone", t("Phone Number", "លេខទូរស័ព្ទ")],
                    ].map(([m, label]) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => reset(null, m)}
                        className={`flex-1 py-2.5 text-xs font-bold uppercase tracking-widest outline-none transition ${
                          method === m
                            ? "bg-[#e11d2e] text-white shadow-[0_0_16px_rgba(225,29,46,0.55)]"
                            : "text-white/50 hover:text-white"
                        }`}
                        style={{ clipPath: cut(8) }}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </Cut>
              )}

              {step === "code" ? (
                <>
                  <Field label={t("Verification Code", "លេខកូដផ្ទៀងផ្ទាត់")}>
                    <i className="fa-solid fa-key text-[#e11d2e] text-sm" />
                    <input
                      autoFocus
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      value={form.code}
                      onChange={(e) =>
                        setForm({ ...form, code: e.target.value.replace(/\D/g, "") })
                      }
                      placeholder="••••••"
                      className={`${inputCls} text-center text-xl font-bold tracking-[0.6em]`}
                      required
                    />
                  </Field>
                  {devCode && (
                    <p className="border border-[#f9f002]/40 bg-[#f9f002]/10 px-3 py-2 text-[11px] tracking-wide text-[#f9f002]">
                      DEMO MODE · {t("your code is", "លេខកូដរបស់អ្នកគឺ")}{" "}
                      <b className="text-sm tracking-[0.3em]">{devCode}</b>
                    </p>
                  )}
                  <div className="flex justify-between text-[11px] tracking-wider">
                    <button
                      type="button"
                      onClick={() => reset()}
                      className="text-white/50 hover:text-[#05d9e8]"
                    >
                      ← {t("Change number", "ប្តូរលេខ")}
                    </button>
                    <button
                      type="button"
                      disabled={cooldown > 0}
                      onClick={resend}
                      className="text-[#05d9e8] disabled:text-white/30"
                    >
                      {cooldown > 0
                        ? `${t("Resend in", "ផ្ញើឡើងវិញក្នុង")} ${cooldown}s`
                        : t("Resend code", "ផ្ញើលេខកូដម្តងទៀត")}
                    </button>
                  </div>
                </>
              ) : (
                <>
                  {mode === "signup" && (
                    <Field label={t("Username", "ឈ្មោះអ្នកប្រើប្រាស់")}>
                      <i className="fa-solid fa-user text-[#e11d2e] text-sm" />
                      <input
                        type="text"
                        name="new-username"
                        autoComplete="off"
                        value={form.username}
                        onChange={set("username")}
                        placeholder={t("Choose a username", "ជ្រើសរើសឈ្មោះ")}
                        className={inputCls}
                        required
                      />
                    </Field>
                  )}

                  {usePhone ? (
                    <Field label={t("Phone Number", "លេខទូរស័ព្ទ")}>
                      <span className="flex shrink-0 items-center gap-2 border-r border-white/15 pr-3 text-sm">
                        <img
                          src="https://flagcdn.com/w40/kh.png"
                          alt="KH"
                          className="h-4 w-6 object-cover"
                        />
                        +855
                      </span>
                      <input
                        type="tel"
                        inputMode="tel"
                        name="phone-number"
                        autoComplete="off"
                        value={form.phone}
                        onChange={set("phone")}
                        placeholder="12 345 678"
                        className={inputCls}
                        required
                      />
                    </Field>
                  ) : (
                    <>
                      <Field label={t("Username or Email", "ឈ្មោះ ឬអ៊ីមែល")}>
                        <i className="fa-solid fa-user text-[#e11d2e] text-sm" />
                        <input
                          type="text"
                          autoComplete="username"
                          value={form.identifier}
                          onChange={set("identifier")}
                          placeholder={t("Username or email", "ឈ្មោះ ឬអ៊ីមែល")}
                          className={inputCls}
                          required
                        />
                      </Field>
                      <Field label={t("Password", "ពាក្យសម្ងាត់")}>
                        <i className="fa-solid fa-lock text-[#e11d2e] text-sm" />
                        <input
                          type={showPw ? "text" : "password"}
                          autoComplete="current-password"
                          value={form.password}
                          onChange={set("password")}
                          placeholder={t("Password", "ពាក្យសម្ងាត់")}
                          className={inputCls}
                          required
                        />
                        <button
                          type="button"
                          onClick={() => setShowPw(!showPw)}
                          className="text-sm text-white/40 hover:text-[#05d9e8]"
                          aria-label="Toggle password"
                        >
                          <i className={`fa-solid ${showPw ? "fa-eye-slash" : "fa-eye"}`} />
                        </button>
                      </Field>
                    </>
                  )}
                </>
              )}

              {noAccount && (
                <p className="border border-[#e11d2e]/50 bg-[#e11d2e]/10 px-3 py-2 text-xs text-[#ff6b76]">
                  ⚠{" "}
                  {t(
                    "This phone number hasn't been registered yet.",
                    "លេខទូរស័ព្ទនេះមិនទាន់បានចុះឈ្មោះទេ។"
                  )}{" "}
                  <button
                    type="button"
                    onClick={() => reset("signup")}
                    className="font-bold text-[#05d9e8] underline underline-offset-2"
                  >
                    {t("Sign up now", "ចុះឈ្មោះឥឡូវនេះ")}
                  </button>
                </p>
              )}

              {error && (
                <p className="border border-[#e11d2e]/50 bg-[#e11d2e]/10 px-3 py-2 text-xs text-[#ff6b76]">
                  ⚠ {error}
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                className="h-12 w-full bg-gradient-to-r from-[#e11d2e] to-[#b3121f] text-sm font-black uppercase tracking-[0.25em] text-white shadow-[0_0_24px_rgba(225,29,46,0.4)] transition hover:brightness-125 disabled:opacity-60"
                style={{ clipPath: cut(14) }}
              >
                {busy ? "…" : submitLabel}
              </button>
            </form>

            {FIREBASE_ON && step === "form" && (
              <>
                <div className="my-4 flex items-center gap-3 text-[10px] uppercase tracking-[0.3em] text-white/40">
                  <span className="h-px flex-1 bg-white/15" /> {t("or", "ឬ")} <span className="h-px flex-1 bg-white/15" />
                </div>
                <button
                  type="button"
                  onClick={google}
                  disabled={busy}
                  className="flex h-12 w-full items-center justify-center gap-3 border border-white/20 bg-white/5 text-sm font-bold tracking-wider text-white transition hover:bg-white/10 disabled:opacity-60"
                  style={{ clipPath: cut(14) }}
                >
                  <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden="true">
                    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                  </svg>
                  {t("Continue with Google", "បន្តជាមួយ Google")}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default Login;
