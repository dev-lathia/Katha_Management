# 🏠 Salangpurdham Room Manager

A mobile-first web app for managing room allocations during the family gathering at Salangpurdham. Real-time sync across all team members' devices.

## 🚀 Quick Setup (5 minutes)

### Step 1: Create Firebase Project

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Click **"Add project"** → Name it (e.g., "salangpur-rooms") → Create
3. In the project dashboard, click the **Web icon** `</>` to add a web app
4. Register the app (any nickname) → Copy the `firebaseConfig` object

### Step 2: Paste Firebase Config

Open `src/utils/firebase.js` and replace the placeholder config:

```js
const firebaseConfig = {
  apiKey: "your-actual-api-key",
  authDomain: "your-project.firebaseapp.com",
  projectId: "your-project-id",
  storageBucket: "your-project.appspot.com",
  messagingSenderId: "123456789",
  appId: "your-app-id",
}
```

### Step 3: Enable Firestore

1. In Firebase Console → **Build → Firestore Database**
2. Click **"Create database"**
3. Select **"Start in test mode"** (or production mode with rules below)
4. Choose a region close to you (e.g., `asia-south1` for India)

### Step 4: Create Firestore Indexes

Go to **Firestore → Indexes** and create these composite indexes:
- Collection: `rooms` → Fields: `number` (Ascending)
- Collection: `guests` → Fields: `createdAt` (Descending)
- Collection: `allocations` → Fields: `createdAt` (Descending)

> Or just run the app — Firebase will show clickable links in the console to create any missing indexes automatically!

### Step 5: Deploy

```bash
# Install Firebase CLI (one-time)
npm install -g firebase-tools

# Login to Firebase
firebase login

# Update .firebaserc with your project ID
# Then deploy:
npm run build
firebase deploy
```

Your app is now live at: `https://your-project-id.web.app` 🎉

## 💻 Development

```bash
# Install dependencies
npm install

# Start dev server
npm run dev

# Build for production
npm run build
```

## 🔑 Default Login

- **Password:** `salangpur2026`
- Change it from Settings → Change Password after first login

## 📱 Features

- **Dashboard** — Day-by-day overview with occupancy stats
- **Room Management** — Add/edit rooms, bulk add, capacity tracking
- **Guest Management** — Guest groups with contact info, family tags, stay dates
- **Smart Allocation** — Assign guests to rooms with capacity optimization
- **Real-time Sync** — All changes sync instantly across all devices
- **Reports** — Head counts, meal planning, room utilization charts
- **Quick Share** — Copy guest lists and room summaries for WhatsApp

## 🔒 Firestore Security Rules (Optional)

For production, add these rules in Firebase Console → Firestore → Rules:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if true;
    }
  }
}
```

> Since this is a private family app with password protection, open rules are fine. For stricter security, you can add Firebase Auth later.

## 📂 Project Structure

```
src/
├── components/
│   ├── allocation/    # Room allocation view & smart suggestions
│   ├── common/        # Reusable UI components (Modal, Toast, etc.)
│   ├── dashboard/     # Dashboard with stats & room grid
│   ├── guests/        # Guest management
│   ├── layout/        # App layout, navigation, login
│   ├── rooms/         # Room management
│   └── settings/      # Settings, reports, data management
├── hooks/             # Custom React hooks for Firebase
├── utils/             # Firebase config, helpers, allocation engine
├── App.jsx            # Root component with context providers
└── main.jsx           # Entry point
```
