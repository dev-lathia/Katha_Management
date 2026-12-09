import { initializeApp } from 'firebase/app'
import {
  getFirestore,
  collection,
  getDocs,
  doc,
  writeBatch,
} from 'firebase/firestore'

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

async function clearMehmanOnly() {
  console.log('Connecting to Firestore to clear "mehman" collection...')
  
  // 1. Fetch only mehman collection
  const mehmanSnap = await getDocs(collection(db, 'mehman'))
  console.log(`Found ${mehmanSnap.docs.length} records in "mehman" collection.`)

  if (mehmanSnap.empty) {
    console.log('Collection "mehman" is already empty!')
  } else {
    // Delete in batches of up to 400
    const docs = mehmanSnap.docs
    const chunkSize = 400
    for (let i = 0; i < docs.length; i += chunkSize) {
      const chunk = docs.slice(i, i + chunkSize)
      const batch = writeBatch(db)
      chunk.forEach((d) => {
        batch.delete(doc(db, 'mehman', d.id))
      })
      await batch.commit()
      console.log(`Deleted chunk ${i + 1} to ${Math.min(i + chunkSize, docs.length)}...`)
    }
    console.log(`Successfully deleted all ${docs.length} records from "mehman" collection!`)
  }

  // 2. Double check room collections to ensure they are untouched
  const roomsSnap = await getDocs(collection(db, 'rooms'))
  const guestsSnap = await getDocs(collection(db, 'guests'))
  const allocationsSnap = await getDocs(collection(db, 'allocations'))
  console.log(`\nVerification of Room Data:`)
  console.log(`- Rooms count: ${roomsSnap.docs.length} (Untouched ✓)`)
  console.log(`- Room Guests count: ${guestsSnap.docs.length} (Untouched ✓)`)
  console.log(`- Allocations count: ${allocationsSnap.docs.length} (Untouched ✓)`)
}

clearMehmanOnly()
  .then(() => {
    console.log('\nClear Mehman process finished successfully.')
    process.exit(0)
  })
  .catch((err) => {
    console.error('Error clearing mehman data:', err)
    process.exit(1)
  })
