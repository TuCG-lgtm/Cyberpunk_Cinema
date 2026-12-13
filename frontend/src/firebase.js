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

// Loads Firebase ahead of the click, so the browser doesn't block the pop-up.
export function prepareGoogle() {
  if (FIREBASE_ON) getAuthInstance().catch(() => {});
}

// Opens Google's pop-up. Returns a Firebase ID token, or null if the user closed it.
export async function signInWithGoogle() {
  const { GoogleAuthProvider, signInWithPopup } = await import("firebase/auth");
  const auth = await getAuthInstance();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  try {
    const result = await signInWithPopup(auth, provider);
    return await result.user.getIdToken();
  } catch (e) {
    if (e.code === "auth/popup-closed-by-user" || e.code === "auth/cancelled-popup-request") return null;
    console.error("[Google sign-in]", e.code, e.message);
    const messages = {
      "auth/popup-blocked": "Your browser blocked the Google window. Allow pop-ups and try again.",
      "auth/unauthorized-domain": "This web address isn't allowed for Google sign-in yet.",
      "auth/operation-not-allowed": "Google sign-in is switched off in Firebase.",
    };
    throw new Error(messages[e.code] || `Google sign-in failed (${e.code || e.message})`);
  }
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
