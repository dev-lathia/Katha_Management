import { initializeApp } from 'firebase/app'
import {
  getFirestore,
  collection,
  doc,
  writeBatch,
  getDocs,
  deleteDoc,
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

// Helper to generate realistic arrival timestamps for today and yesterday
function makeTimestamp(hoursAgo, minutesOffset = 0) {
  const d = new Date()
  d.setHours(d.getHours() - hoursAgo)
  d.setMinutes(d.getMinutes() - minutesOffset)
  return d.toISOString()
}

const NEW_DUMMY_GUESTS = [
  // ── Day 1 Arrivals (Mandva, Surat, Ahmedabad, Rajkot, Bhavnagar) ──
  {
    name: 'Ramesh Patel & Family',
    phone: '9825101234',
    cityOrVillage: 'Surat',
    reference: 'Vinodbhai',
    dayNum: 1,
    peopleCount: 4,
    giftUnits: 2,
    additionalNames: 'Pareshbhai Patel',
    isGiftCompleted: true,
    isAnnounced: true,
    tags: ['Family Relative'],
    notes: 'Arrived by car from Surat, will attend morning session',
    createdAt: makeTimestamp(8, 15),
  },
  {
    name: 'Mansukhbhai Gondalia Family',
    phone: '9898011223',
    cityOrVillage: 'Mandva',
    reference: 'Kanti Trustee',
    dayNum: 1,
    peopleCount: 6,
    giftUnits: 3,
    additionalNames: 'Hareshbhai, Bhaveshbhai',
    isGiftCompleted: false,
    isAnnounced: false,
    tags: ['VIP', 'Special Guest'],
    notes: 'Yajman family from Mandva village',
    createdAt: makeTimestamp(7, 45),
  },
  {
    name: 'Shantilal Shah',
    phone: '9879512345',
    cityOrVillage: 'Ahmedabad',
    reference: 'Dineshbhai',
    dayNum: 1,
    peopleCount: 2,
    giftUnits: 1,
    additionalNames: '',
    isGiftCompleted: false,
    isAnnounced: false,
    tags: ['Trustee'],
    notes: 'Priority seating in Front Row A',
    createdAt: makeTimestamp(7, 30),
  },
  {
    name: 'Pravinbhai Vaghani & Brothers',
    phone: '9426811223',
    cityOrVillage: 'Bhavnagar',
    reference: 'Mansukhbhai',
    dayNum: 1,
    peopleCount: 5,
    giftUnits: 2,
    additionalNames: 'Bharatbhai Vaghani',
    isGiftCompleted: true,
    isAnnounced: true,
    tags: ['VIP', 'Samaj Leader'],
    notes: 'Bhavnagar Diamond Association committee',
    createdAt: makeTimestamp(7, 10),
  },
  {
    name: 'Jagdishbhai Savani',
    phone: '9824098765',
    cityOrVillage: 'Rajkot',
    reference: 'Praful Kaka',
    dayNum: 1,
    peopleCount: 3,
    giftUnits: 1,
    additionalNames: '',
    isGiftCompleted: true,
    isAnnounced: false,
    tags: ['Special Guest'],
    notes: 'Seated in Main Mandap Block B',
    createdAt: makeTimestamp(6, 50),
  },
  {
    name: 'Kishorbhai Mehta Family',
    phone: '9909988776',
    cityOrVillage: 'Mandva',
    reference: 'Vinodbhai',
    dayNum: 1,
    peopleCount: 6,
    giftUnits: 3,
    additionalNames: 'Nareshbhai, Hiteshbhai',
    isGiftCompleted: false,
    isAnnounced: false,
    tags: ['Family Relative'],
    notes: 'Mandva native family, staying until evening Aarti',
    createdAt: makeTimestamp(6, 30),
  },
  {
    name: 'Ghanshyambhai Moradiya',
    phone: '9712345678',
    cityOrVillage: 'Surat',
    reference: 'Shaileshbhai',
    dayNum: 1,
    peopleCount: 2,
    giftUnits: 1,
    additionalNames: '',
    isGiftCompleted: true,
    isAnnounced: true,
    tags: ['VIP'],
    notes: 'Felicitation on stage completed',
    createdAt: makeTimestamp(6, 15),
  },
  {
    name: 'Babubhai Lathiya & Sons',
    phone: '9825234567',
    cityOrVillage: 'Mandva',
    reference: 'Trustee Board',
    dayNum: 1,
    peopleCount: 8,
    giftUnits: 4,
    additionalNames: 'Kiritbhai, Mukeshbhai, Sanjaybhai',
    isGiftCompleted: false,
    isAnnounced: true,
    tags: ['Trustee', 'VIP'],
    notes: 'Mandva temple renovation donor family',
    createdAt: makeTimestamp(5, 55),
  },
  {
    name: 'Dhirubhai Kotadiya',
    phone: '9427788990',
    cityOrVillage: 'Ahmedabad',
    reference: 'Hasmukhbhai',
    dayNum: 1,
    peopleCount: 4,
    giftUnits: 2,
    additionalNames: 'Ashwinbhai Kotadiya',
    isGiftCompleted: true,
    isAnnounced: false,
    tags: ['Samaj Leader'],
    notes: 'Arrived for morning Vyas Pujan',
    createdAt: makeTimestamp(5, 40),
  },
  {
    name: 'Vallabhbhai Kakadiya',
    phone: '9898123456',
    cityOrVillage: 'Rajkot',
    reference: 'Vinodbhai',
    dayNum: 1,
    peopleCount: 3,
    giftUnits: 1,
    additionalNames: '',
    isGiftCompleted: true,
    isAnnounced: true,
    tags: ['Special Guest'],
    notes: 'Rajkot Satsang Mandal coordinator',
    createdAt: makeTimestamp(5, 20),
  },
  {
    name: 'Chandubhai Virani Family',
    phone: '9825099887',
    cityOrVillage: 'Surat',
    reference: 'Dineshbhai',
    dayNum: 1,
    peopleCount: 5,
    giftUnits: 2,
    additionalNames: 'Bipinbhai Virani',
    isGiftCompleted: false,
    isAnnounced: false,
    tags: ['Family Relative'],
    notes: 'Katargam Surat',
    createdAt: makeTimestamp(4, 50),
  },
  {
    name: 'Naranbhai Chovatiya',
    phone: '9426912345',
    cityOrVillage: 'Bhavnagar',
    reference: 'Praful Kaka',
    dayNum: 1,
    peopleCount: 2,
    giftUnits: 1,
    additionalNames: '',
    isGiftCompleted: true,
    isAnnounced: false,
    tags: ['Special Guest'],
    notes: 'Bhavnagar Mahuva road',
    createdAt: makeTimestamp(4, 30),
  },
  {
    name: 'Hasmukhbhai Bhesaniya & Brothers',
    phone: '9727788112',
    cityOrVillage: 'Mandva',
    reference: 'Kanti Trustee',
    dayNum: 1,
    peopleCount: 7,
    giftUnits: 3,
    additionalNames: 'Rasikbhai, Vasantbhai',
    isGiftCompleted: false,
    isAnnounced: true,
    tags: ['VIP', 'Samaj Leader'],
    notes: 'Mandva community youth leadership',
    createdAt: makeTimestamp(4, 10),
  },
  {
    name: 'Nitinbhai Dholakiya',
    phone: '9824123890',
    cityOrVillage: 'Surat',
    reference: 'Shaileshbhai',
    dayNum: 1,
    peopleCount: 3,
    giftUnits: 1,
    additionalNames: '',
    isGiftCompleted: true,
    isAnnounced: true,
    tags: ['VIP'],
    notes: 'Stage presence requested by organizers',
    createdAt: makeTimestamp(3, 45),
  },
  {
    name: 'Kantibhai Gondaliya & Sons',
    phone: '9825566778',
    cityOrVillage: 'Mandva',
    reference: 'Trustee Board',
    dayNum: 1,
    peopleCount: 6,
    giftUnits: 2,
    additionalNames: 'Dharmeshbhai Gondaliya',
    isGiftCompleted: false,
    isAnnounced: false,
    tags: ['Family Relative'],
    notes: 'Mandva local family',
    createdAt: makeTimestamp(3, 20),
  },
  {
    name: 'Bharatbhai Radadiya',
    phone: '9978123456',
    cityOrVillage: 'Ahmedabad',
    reference: 'Vinodbhai',
    dayNum: 1,
    peopleCount: 4,
    giftUnits: 2,
    additionalNames: 'Manishbhai Radadiya',
    isGiftCompleted: true,
    isAnnounced: false,
    tags: ['Special Guest'],
    notes: 'Nikol Ahmedabad group',
    createdAt: makeTimestamp(2, 50),
  },
  {
    name: 'Mukeshbhai Chodvadiya',
    phone: '9879012345',
    cityOrVillage: 'Rajkot',
    reference: 'Dineshbhai',
    dayNum: 1,
    peopleCount: 2,
    giftUnits: 1,
    additionalNames: '',
    isGiftCompleted: false,
    isAnnounced: false,
    tags: ['Samaj Leader'],
    notes: 'Mavdi Plot Rajkot',
    createdAt: makeTimestamp(2, 30),
  },
  {
    name: 'Jayantibhai Gabani Family',
    phone: '9825988776',
    cityOrVillage: 'Surat',
    reference: 'Praful Kaka',
    dayNum: 1,
    peopleCount: 5,
    giftUnits: 2,
    additionalNames: 'Ketanbhai Gabani',
    isGiftCompleted: true,
    isAnnounced: true,
    tags: ['VIP', 'Trustee'],
    notes: 'Diamond merchant Surat, Yajman donor',
    createdAt: makeTimestamp(2, 0),
  },

  // ── Day 2 Arrivals (Advance Registrations & Day 2 Listeners) ──
  {
    name: 'Himmatbhai Kaswala & Family',
    phone: '9428011223',
    cityOrVillage: 'Mandva',
    reference: 'Vinodbhai',
    dayNum: 2,
    peopleCount: 5,
    giftUnits: 2,
    additionalNames: 'Chiragbhai Kaswala',
    isGiftCompleted: false,
    isAnnounced: false,
    tags: ['Family Relative'],
    notes: 'Attending Day 2 morning discourse',
    createdAt: makeTimestamp(1, 40),
  },
  {
    name: 'Dineshbhai Zalavadiya',
    phone: '9825123999',
    cityOrVillage: 'Surat',
    reference: 'Shaileshbhai',
    dayNum: 2,
    peopleCount: 3,
    giftUnits: 1,
    additionalNames: '',
    isGiftCompleted: true,
    isAnnounced: false,
    tags: ['Special Guest'],
    notes: 'Varachha Surat group',
    createdAt: makeTimestamp(1, 20),
  },
  {
    name: 'Ashwinbhai Sojitra & Brothers',
    phone: '9898765432',
    cityOrVillage: 'Bhavnagar',
    reference: 'Kanti Trustee',
    dayNum: 2,
    peopleCount: 7,
    giftUnits: 3,
    additionalNames: 'Chetanbhai, Mayurbhai',
    isGiftCompleted: false,
    isAnnounced: true,
    tags: ['VIP', 'Samaj Leader'],
    notes: 'Bhavnagar industrialist family',
    createdAt: makeTimestamp(1, 0),
  },
  {
    name: 'Maheshbhai Thummar',
    phone: '9879123400',
    cityOrVillage: 'Ahmedabad',
    reference: 'Mansukhbhai',
    dayNum: 2,
    peopleCount: 4,
    giftUnits: 2,
    additionalNames: 'Nileshbhai Thummar',
    isGiftCompleted: false,
    isAnnounced: false,
    tags: ['Special Guest'],
    notes: 'Bopal Ahmedabad',
    createdAt: makeTimestamp(0, 45),
  },
  {
    name: 'Vipulbhai Mangukiya Family',
    phone: '9426333444',
    cityOrVillage: 'Rajkot',
    reference: 'Praful Kaka',
    dayNum: 2,
    peopleCount: 3,
    giftUnits: 1,
    additionalNames: '',
    isGiftCompleted: true,
    isAnnounced: true,
    tags: ['VIP'],
    notes: 'Stage blessings scheduled for 11:30 AM',
    createdAt: makeTimestamp(0, 30),
  },
  {
    name: 'Hareshbhai Gondalia & Sons',
    phone: '9825444555',
    cityOrVillage: 'Mandva',
    reference: 'Trustee Board',
    dayNum: 2,
    peopleCount: 6,
    giftUnits: 2,
    additionalNames: 'Alpeshbhai Gondalia',
    isGiftCompleted: false,
    isAnnounced: false,
    tags: ['Family Relative', 'VIP'],
    notes: 'Mandva village prominent farmer family',
    createdAt: makeTimestamp(0, 15),
  },
]

async function seed() {
  console.log(`Connecting to Firestore project: ${firebaseConfig.projectId}...`)

  // 1. Delete all existing records in 'mehman' to prevent stale / misconfigured docs
  const existingSnap = await getDocs(collection(db, 'mehman'))
  console.log(`Clearing ${existingSnap.size} existing records from 'mehman' collection...`)

  let deleteBatch = writeBatch(db)
  let opCount = 0
  for (const docSnap of existingSnap.docs) {
    deleteBatch.delete(docSnap.ref)
    opCount++
    if (opCount >= 400) {
      await deleteBatch.commit()
      deleteBatch = writeBatch(db)
      opCount = 0
    }
  }
  if (opCount > 0) {
    await deleteBatch.commit()
  }
  console.log('Existing records deleted successfully.')

  // 2. Insert new realistic guest records
  const insertBatch = writeBatch(db)
  let count = 0

  for (const item of NEW_DUMMY_GUESTS) {
    const docRef = doc(collection(db, 'mehman'))
    insertBatch.set(docRef, {
      name: item.name,
      phone: item.phone,
      cityOrVillage: item.cityOrVillage,
      reference: item.reference,
      dayNum: item.dayNum,
      peopleCount: item.peopleCount,
      giftUnits: item.giftUnits,
      additionalNames: item.additionalNames,
      giftsGivenCount: item.isGiftCompleted ? item.giftUnits : 0,
      isGiftCompleted: item.isGiftCompleted,
      isAnnounced: item.isAnnounced,
      tags: item.tags,
      notes: item.notes,
      createdBy: 'Reception Desk',
      createdAt: item.createdAt,
      updatedAt: item.createdAt,
    })
    count++
  }

  await insertBatch.commit()
  console.log(`Successfully committed ${count} fresh dummy records with Day, Mandva chips, and dynamic prasad fields!`)
  process.exit(0)
}

seed().catch((err) => {
  console.error('Error seeding data:', err)
  process.exit(1)
})
