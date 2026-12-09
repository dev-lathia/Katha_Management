import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs } from "firebase/firestore";
import fs from "fs";

const firebaseConfig = {
  apiKey: "AIzaSyBm-iwrfvl8O-JH1gioKqe5v523SEgKUro",
  authDomain: "salangpur-katha-room-manager.firebaseapp.com",
  projectId: "salangpur-katha-room-manager",
  storageBucket: "salangpur-katha-room-manager.firebasestorage.app",
  messagingSenderId: "860627476266",
  appId: "1:860627476266:web:e501f7400e15e5b9ba0853"
};

async function backup() {
  const app = initializeApp(firebaseConfig);
  const db = getFirestore(app);
  const snap = await getDocs(collection(db, "organizers"));
  const data = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  
  if (!fs.existsSync("src/data")) {
    fs.mkdirSync("src/data", { recursive: true });
  }
  fs.writeFileSync("src/data/organizers_backup.json", JSON.stringify(data, null, 2), "utf8");
  console.log(`Successfully backed up ${data.length} organizers to src/data/organizers_backup.json`);
  process.exit(0);
}

backup().catch(console.error);
