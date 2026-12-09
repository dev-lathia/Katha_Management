import { initializeApp } from 'firebase/app'
import {
  getFirestore,
  collection,
  getDocs,
  doc,
  writeBatch,
  serverTimestamp,
} from 'firebase/firestore'
import { SAMPLE_MEHMAN_DATA } from '../src/utils/dummyMehman.js'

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

async function seedAartiToFirestore() {
  console.log('Connecting to Firestore...')
  const snapshot = await getDocs(collection(db, 'mehman'))

  if (snapshot.empty) {
    console.log('Collection mehman is empty. Seeding all SAMPLE_MEHMAN_DATA with Aarti records...')
    const batch = writeBatch(db)
    SAMPLE_MEHMAN_DATA.forEach((item) => {
      const newDoc = doc(collection(db, 'mehman'))
      batch.set(newDoc, {
        ...item,
        giftsGivenCount: item.isGiftCompleted ? item.giftUnits : 0,
        createdBy: 'Demo Seeder',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    })
    await batch.commit()
    console.log(`Seeded ${SAMPLE_MEHMAN_DATA.length} records to Firestore.`)
  } else {
    console.log(`Found ${snapshot.docs.length} existing mehman records in Firestore. Synchronizing Aarti status...`)
    const batch = writeBatch(db)
    let updatedCount = 0

    snapshot.docs.forEach((d) => {
      const current = d.data()
      // Find matching sample entry by name
      const match = SAMPLE_MEHMAN_DATA.find((s) => s.name === current.name)
      if (match && (match.hasAarti !== current.hasAarti || match.isAartiCompleted !== current.isAartiCompleted)) {
        batch.update(d.ref, {
          hasAarti: !!match.hasAarti,
          isAartiCompleted: !!match.isAartiCompleted,
          updatedAt: serverTimestamp(),
        })
        updatedCount++
      }
    })

    if (updatedCount > 0) {
      await batch.commit()
      console.log(`Updated ${updatedCount} live records with Aarti flags in Firestore!`)
    } else {
      console.log('All matching records already had Aarti flags up to date.')
    }
  }

  process.exit(0)
}

seedAartiToFirestore().catch((err) => {
  console.error('Error seeding Aarti data:', err)
  process.exit(1)
})
