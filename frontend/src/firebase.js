// Firebase Phone Auth (SMS codes). Active only when VITE_FIREBASE_API_KEY is set.
export const FIREBASE_ON = !!import.meta.env.VITE_FIREBASE_API_KEY;

let authPromise;
function getAuthInstance() {
  if (!authPromise) {
    authPromise = (async () => {
      const { initializeApp } = await import("firebase/app");
      const { getAuth } = await import("firebase/auth");
      const app = initializeApp({
        apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
        authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
        projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
        appId: import.meta.env.VITE_FIREBASE_APP_ID,
      });
      return getAuth(app);
    })();
  }
  return authPromise;
}

// "012 345 678" / "+85512345678" -> "+85512345678"
export function toE164(input) {
  let d = String(input || "").replace(/\D/g, "");
  if (d.startsWith("855")) d = d.slice(3);
  d = d.replace(/^0+/, "");
  return "+855" + d;
}

let verifier;
// Sends the SMS. Returns a confirmation object to pass to confirmCode().
export async function sendFirebaseCode(phone) {
  const { RecaptchaVerifier, signInWithPhoneNumber } = await import("firebase/auth");
  const auth = await getAuthInstance();
  if (verifier) {
    try { verifier.clear(); } catch { /* ignore */ }
  }
  const holder = document.getElementById("recaptcha-container");
  holder.innerHTML = "";
  const el = document.createElement("div");
  holder.appendChild(el);
  verifier = new RecaptchaVerifier(auth, el, { size: "invisible" });
  try {
    return await signInWithPhoneNumber(auth, toE164(phone), verifier);
  } catch (e) {
    try { verifier.clear(); } catch { /* ignore */ }
    throw e;
  }
}

// Checks the SMS code, returns a Firebase ID token for the server to verify.
export async function confirmFirebaseCode(confirmation, code) {
  const cred = await confirmation.confirm(code);
  return cred.user.getIdToken();
}

const MESSAGES = {
  "auth/invalid-phone-number": "That phone number isn't valid.",
  "auth/too-many-requests": "Too many attempts. Please wait a while and try again.",
  "auth/invalid-verification-code": "Wrong code",
  "auth/code-expired": "Code expired. Request a new one.",
  "auth/captcha-check-failed": "Security check failed. Refresh the page and try again.",
  "auth/quota-exceeded": "SMS limit reached for today. Try again later.",
  "auth/operation-not-allowed": "Firebase blocked this request: phone sign-in is off, or Cambodia (+855) isn't allowed in Authentication > Settings > SMS region policy.",
  "auth/billing-not-enabled": "Firebase needs billing enabled to text real numbers.",
};
export function firebaseMessage(e) {
  console.error("[Firebase phone auth]", e && e.code, e && e.message);
  return MESSAGES[e && e.code] || (e && e.code ? `SMS error (${e.code})` : e.message);
}
