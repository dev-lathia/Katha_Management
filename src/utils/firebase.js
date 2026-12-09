import { initializeApp, getApps } from 'firebase/app'
import {
  getFirestore,
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  getDocsFromServer,
  getDoc,
  getDocFromServer,
  setDoc,
  onSnapshot,
  query,
  orderBy,
  where,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore'

// ──────────────────────────────────────────────────────
// 🔥 FIREBASE LIVE CONFIG
// ──────────────────────────────────────────────────────
const firebaseConfig = {
  apiKey: "AIzaSyBm-iwrfvl8O-JH1gioKqe5v523SEgKUro",
  authDomain: "salangpur-katha-room-manager.firebaseapp.com",
  projectId: "salangpur-katha-room-manager",
  storageBucket: "salangpur-katha-room-manager.firebasestorage.app",
  messagingSenderId: "860627476266",
  appId: "1:860627476266:web:e501f7400e15e5b9ba0853"
}
// ──────────────────────────────────────────────────────

export const isFirebaseConfigured = true

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0]
const db = getFirestore(app)

export {
  app,
  db,
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  getDocsFromServer,
  getDoc,
  getDocFromServer,
  setDoc,
  onSnapshot,
  query,
  orderBy,
  where,
  serverTimestamp,
  writeBatch,
}
