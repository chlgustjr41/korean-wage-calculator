import { initializeApp } from "firebase/app";
import { GoogleAuthProvider, getAuth, signInWithPopup, signOut } from "firebase/auth";
import { getDatabase } from "firebase/database";
import { firebaseConfig } from "./config";

/** When true, data lives in this browser's localStorage and no sign-in is needed. */
export const LOCAL_MODE = import.meta.env.VITE_LOCAL_MODE === "1";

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
