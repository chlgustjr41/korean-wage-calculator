import { initializeApp } from "firebase/app";
import { GoogleAuthProvider, getAuth, signInWithPopup, signOut } from "firebase/auth";
import { getDatabase } from "firebase/database";
import { firebaseConfig as exampleConfig } from "./config.example";

/** When true, data lives in this browser's localStorage and no sign-in is needed. */
export const LOCAL_MODE = import.meta.env.VITE_LOCAL_MODE === "1";

// src/data/config.ts is git-ignored; a fresh clone does not have it. Load it only when present so
// `npm run dev:local` still works, and fall back to the example values (enough to boot local mode).
const configModules = import.meta.glob("./config.ts", { eager: true }) as Record<string, { firebaseConfig: Record<string, string> }>;
const realConfig = configModules["./config.ts"]?.firebaseConfig;

if (!realConfig && !LOCAL_MODE) {
  throw new Error("src/data/config.ts가 없습니다. src/data/config.example.ts를 config.ts로 복사하고 Firebase 값을 채우세요.");
}

// getAuth() throws on an empty apiKey, so local mode (which never signs in) gets a placeholder.
const firebaseConfig: Record<string, string> = realConfig ?? { ...exampleConfig, apiKey: "local-mode-placeholder" };

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getDatabase(app);

const googleProvider = new GoogleAuthProvider();

export function signInWithGoogle() {
  return signInWithPopup(auth, googleProvider);
}

export function logout() {
  if (LOCAL_MODE) return Promise.resolve();
  return signOut(auth);
}
