import { initializeApp } from 'firebase/app'
import { getFirestore, doc, getDoc, setDoc } from 'firebase/firestore'

const firebaseConfig = {
  apiKey: "AIzaSyBm-iwrfvl8O-JH1gioKqe5v523SEgKUro",
  authDomain: "salangpur-katha-room-manager.firebaseapp.com",
  projectId: "salangpur-katha-room-manager",
  storageBucket: "salangpur-katha-room-manager.firebasestorage.app",
  messagingSenderId: "860627476266",
  appId: "1:860627476266:web:e501f7400e15e5b9ba0853"
}

const app = initializeApp(firebaseConfig)
const db = getFirestore(app)

async function updatePassword() {
  const ref = doc(db, 'config', 'event')
  const snap = await getDoc(ref)
  console.log('Current config before update:', snap.data()?.roomPassword, snap.data()?.mehmanPassword)
  await setDoc(ref, {
    roomPassword: 'Rooms',
    password: 'Rooms',
    mehmanPassword: 'Mehman'
  }, { merge: true })
  const updatedSnap = await getDoc(ref)
  console.log('Updated config passwords in Firestore:', updatedSnap.data()?.roomPassword, updatedSnap.data()?.mehmanPassword)
  process.exit(0)
}

updatePassword().catch((err) => {
  console.error(err)
  process.exit(1)
})
