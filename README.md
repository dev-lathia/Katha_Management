# 🪔 Katha Management Portal (Salangpurdham)

A mobile-first Progressive Web App (PWA) for end-to-end event hospitality management during **Shreemad Bhagwat Katha — Salangpurdham**. It combines **Room & Accommodation Management** with **Katha Guest (Mehman) Reception & Stage Tracking**, with real-time Firebase Firestore sync across all team devices.

---

## ✨ Modules & Key Features

### 1. 🏠 Katha Rooms (Accommodation Management)
- **Live Day-by-Day Dashboard:** View room occupancy, vacant/full/partial rooms, guest arrivals & departures, and unallocated guests for each event day.
- **Room Directory & Bulk Add:** Add individual rooms or bulk-add room ranges with floor/block labels, bed capacities, and availability windows.
- **Guest Management:** Track guest/family groups, member counts, member names, phone numbers, arrival/departure days & times, family tags, and check-out status (`confirmed`, `tentative`, `cancelled`, `checked_out`).
- **Phone Contact Picker:** Pick guest or organizer names and 10-digit mobile numbers directly from the phone's address book on supported Android/Chromium mobile browsers (`navigator.contacts`).
- **Smart Room Allocation & Split:** Intelligent room suggestions, multi-room family splits, extra floor mattress (`+1`) tracking, and conflict detection.
- **Core Organizers (Host Families):** Manage reserved organizer rooms with confirmation prompts when accommodating close guests.
- **1-Tap WhatsApp Room Slips:** Send formatted Gujarati room slips with stay dates, room details, meal timings, and coordinator contacts.
- **Reports & Exports:** Daily headcounts, meal planning estimates, room utilization, and Excel/printable summaries.

### 2. 🙏 Katha Guests / Mehman (Reception & Stage Management)
- **Rapid Listener Registration:** Register attending guests/families with city/village, reference, people count, tags, gift units, and Aarti participation.
- **Seva & Gift Tracking:** Track prasad/gift completion, Haar (garland) status, Stage Announcement status, and Aarti completion with bulk actions.
- **Stage Checklist View:** Dedicated view for stage/announcement coordinators.
- **Excel Export:** Export filtered or complete Mehman lists to `.xlsx`.

### 3. 🔐 Role-Based Access & PWA
- **Three Access Roles:**
  - **Admin:** Full access to both modules, organizer management, passwords, and settings.
  - **Katha Rooms Team:** Access to Dashboard, Rooms, Guests, Allocation, and Event/Organizers info.
  - **Katha Guests (Mehman) Team:** Access to Mehman Feed, Stage Checklist, and Mehman settings.
- **Offline-Resilient PWA:** Installable on Android/iOS/Desktop with Service Worker caching (`public/sw.js`) and `localStorage` fallback.

---

## 🛠️ Tech Stack

- **Frontend:** React 18, Vite 5, Tailwind CSS 3, Lucide Icons
- **Backend / Database:** Firebase Firestore (real-time listeners + batch writes)
- **Hosting:** Firebase Hosting (multi-site: `katharooms` & `bhagwatkatha`)
- **Utilities:** `xlsx` (Excel import/export), Web Contact Picker API, Web Share API

---

## 📁 Project Structure

```text
├── backup/                        # Full archived data backup (Excel, Markdown, JSON)
├── public/                        # PWA icons, manifest.json, sw.js, version.json
├── scripts/                       # One-off Firestore utility/seed scripts
├── src/
│   ├── components/
│   │   ├── allocation/            # Smart room allocation & slot views
│   │   ├── common/                # Shared UI components (Modal, Toast, DaySelector, etc.)
│   │   ├── dashboard/             # Dashboard stats, room grid, arrivals/departures
│   │   ├── guests/                # Guest list, detail, add/edit, allocate modals
│   │   ├── layout/                # TopBar, BottomNav, LoginScreen, Layout
│   │   ├── mehman/                # Mehman registration, cards, stage checklist, export
│   │   ├── rooms/                 # Room directory, bulk add, room detail
│   │   └── settings/              # Event config, organizers, reports, security
│   ├── context/                   # AppContext provider
│   ├── hooks/                     # Custom hooks (useAuth, useRooms, useGuests, useAllocations, useOrganizers, useMehman, useEventConfig)
│   └── utils/                     # Firebase, allocation engine, WhatsApp slip, helpers, contact picker
├── .firebaserc                    # Firebase project alias
├── firebase.json                  # Firebase Hosting & cache header rules
├── firestore.rules                # Firestore security rules
└── package.json
```

---

## 🚀 How to Connect & Run Locally

### Prerequisites
- **Node.js** (v18 or newer recommended)
- **npm** (comes with Node.js)
- A **Firebase** project (for live sync & hosting)

### 1. Install Dependencies
```bash
npm install
```

### 2. Start Local Development Server
```bash
npm run dev
```
The app will open in development mode (usually `http://localhost:5173`).

### 3. Connect Your Own Firebase Project (If Setting Up Fresh)
1. Go to [Firebase Console](https://console.firebase.google.com/) and create a project.
2. Add a **Web App** (`</>`) and copy your `firebaseConfig`.
3. Update `firebaseConfig` in `src/utils/firebase.js`:
   ```js
   const firebaseConfig = {
     apiKey: "YOUR_API_KEY",
     authDomain: "YOUR_PROJECT.firebaseapp.com",
     projectId: "YOUR_PROJECT_ID",
     storageBucket: "YOUR_PROJECT.firebasestorage.app",
     messagingSenderId: "YOUR_SENDER_ID",
     appId: "YOUR_APP_ID",
   }
   ```
4. Enable **Firestore Database** in Firebase Console (choose a nearby region such as `asia-south1`).
5. Deploy or paste `firestore.rules` in **Firestore → Rules**.
6. Update `.firebaserc` with your Firebase Project ID:
   ```json
   {
     "projects": {
       "default": "your-firebase-project-id"
     }
   }
   ```
7. Update `firebase.json` if you use a single default hosting site instead of multi-site (`bhagwatkatha` / `katharooms`).

### 4. Firestore Collections Used
- `config/event` — Event name, venue, start date, total days, meal timings, passwords, WhatsApp slip template.
- `rooms` — Room number, capacity, floor, notes, active status.
- `guests` — Guest family details, member count/names, stay days, status.
- `allocations` — Links `guestId` to `roomId` with day range, member count, split label, and extra beds.
- `organizers` — Core organizer families, roles, reserved room numbers, and status.
- `mehman` — Katha listener/guest entries, gift/haar/announcement/aarti flags.

---

## 📦 Build & Deploy to Firebase Hosting

1. *(Recommended when releasing UI updates)* Bump the cache version in `public/sw.js` (e.g., `katharooms-v21` → `katharooms-v22`).
2. Build the production bundle:
   ```bash
   npm run build
   ```
3. Login to Firebase (first time only):
   ```bash
   npx firebase login
   ```
4. Deploy hosting:
   ```bash
   npx firebase deploy --only hosting
   ```

---

## 🔑 Access & Passwords

- **Admin Master Password:** Configured in `src/hooks/useAuth.js` (grants full access to all modules and Settings).
- **Rooms Team / Mehman Team Passwords:** Stored dynamically in Firestore (`config/event`) and editable anytime from **More → Security** when logged in as Admin (defaults: `Rooms` and `Mehman`).

---

## 💾 Data Backup (`backup/`)

The `backup/` folder contains a full post-event snapshot (all rooms cleared, all guests & organizers checked out on Day 7):
- `backup/Salangpur_Katha_Full_Data_Backup.xlsx` — Multi-sheet Excel workbook
- `backup/FULL_DATA_BACKUP.md` — Human-readable Markdown tables
- `backup/firestore_raw_backup.json` — Complete JSON export of all Firestore collections
