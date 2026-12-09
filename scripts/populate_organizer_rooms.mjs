import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs, addDoc, serverTimestamp } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyBm-iwrfvl8O-JH1gioKqe5v523SEgKUro",
  authDomain: "salangpur-katha-room-manager.firebaseapp.com",
  projectId: "salangpur-katha-room-manager",
  storageBucket: "salangpur-katha-room-manager.firebasestorage.app",
  messagingSenderId: "860627476266",
  appId: "1:860627476266:web:e501f7400e15e5b9ba0853"
};

function inferFloorFromRoom(roomStr) {
  if (!roomStr) return 'Ground Floor'
  const digits = String(roomStr).match(/\d+/g)
  if (digits && digits.length > 0) {
    const num = parseInt(digits[0], 10)
    if (num >= 400) return '4th Floor'
    if (num >= 300) return '3rd Floor'
    if (num >= 200) return '2nd Floor'
    if (num >= 100) return '1st Floor'
    if (num < 100) return 'Ground Floor'
  }
  if (/g|ground/i.test(roomStr)) return 'Ground Floor'
  return 'Ground Floor'
}

async function populateRooms() {
  const app = initializeApp(firebaseConfig);
  const db = getFirestore(app);
  
  // 1. Get existing rooms
  const roomsSnap = await getDocs(collection(db, "rooms"));
  const existingRoomNumbers = new Set(roomsSnap.docs.map(d => String(d.data().number).trim().toLowerCase()));
  
  // 2. Get organizers
  const orgSnap = await getDocs(collection(db, "organizers"));
  const organizers = orgSnap.docs.map(d => ({ id: d.id, ...d.data() }));
  
  console.log(`Found ${organizers.length} organizers in Firebase.`);
  let createdCount = 0;
  
  for (const org of organizers) {
    if (!org.roomNumbers) continue;
    const parts = String(org.roomNumbers).split(/[,;\/\+\n]|(?:\band\b)/i).map(s => s.trim()).filter(Boolean);
    for (const rNum of parts) {
      if (existingRoomNumbers.has(rNum.toLowerCase())) {
        console.log(`Room "${rNum}" already exists. Skipping.`);
        continue;
      }
      const capacity = Math.max(4, Number(org.memberCount) || 4);
      const floor = inferFloorFromRoom(rNum);
      const notes = `Reserved for ${org.name || 'Core Organizer'}${org.notes ? ` (${org.notes})` : ''}`;
      
      const docRef = await addDoc(collection(db, "rooms"), {
        number: rNum,
        capacity,
        floor,
        notes,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      existingRoomNumbers.add(rNum.toLowerCase());
      createdCount++;
      console.log(`Created Room "${rNum}" (Capacity: ${capacity}, Floor: ${floor}) for "${org.name}" [ID: ${docRef.id}]`);
    }
  }
  
  console.log(`\nDone! Created ${createdCount} rooms in Firebase 'rooms' collection.`);
  process.exit(0);
}

populateRooms().catch(console.error);
