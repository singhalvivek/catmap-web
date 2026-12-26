// firebase — browser Firebase app, auth (or the local Auth emulator in an e2e run) and Google provider singletons; keeps GA4's user in step with auth
import { initializeApp, getApp, getApps } from "firebase/app";
import { connectAuthEmulator, getAuth, GoogleAuthProvider, onAuthStateChanged } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { ENV } from "@/config/env";
import { clientAuthEmulatorHost } from "@/config/authEmulator";
import { setAnalyticsUser } from "@/app/components/analytics";

const firebaseConfig = {
  apiKey: ENV.FIREBASE_API_KEY,
  authDomain: ENV.FIREBASE_AUTH_DOMAIN,
  projectId: ENV.FIREBASE_PROJECT_ID,
  storageBucket: ENV.FIREBASE_STORAGE_BUCKET,
  messagingSenderId: ENV.FIREBASE_MESSAGING_SENDER_ID,
  appId: ENV.FIREBASE_APP_ID,
  measurementId: ENV.FIREBASE_MEASUREMENT_ID,
};

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

export const auth = getAuth(app);
const emulatorHost = clientAuthEmulatorHost();
if (emulatorHost) connectAuthEmulator(auth, `http://${emulatorHost}`, { disableWarnings: true });
export const db = getFirestore(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

// Module scope, so it runs once per page load and only on pages that load Firebase. Keeps
// GA4's user_id and signed_in in step with sign-in, sign-out and a restored session.
if (typeof window !== "undefined") {
  onAuthStateChanged(auth, (user) => setAnalyticsUser(user?.uid ?? null));
}
