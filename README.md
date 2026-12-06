<div align="center">

<img src="./docs/images/hero-banner.svg" alt="Digital Khata Hero Banner" width="100%" />

<br />

[![React 19](https://img.shields.io/badge/React-19.0.0-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Firebase](https://img.shields.io/badge/Firebase-Auth_%26_Firestore-FFCA28?style=for-the-badge&logo=firebase&logoColor=black)](https://firebase.google.com/)
[![Capacitor](https://img.shields.io/badge/Capacitor_8-Android_APK-119EFF?style=for-the-badge&logo=capacitor&logoColor=white)](https://capacitorjs.com/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![Build Android APK](https://github.com/Yug-dev0/DigiTal-Khata/actions/workflows/build-apk.yml/badge.svg)](https://github.com/Yug-dev0/DigiTal-Khata/actions/workflows/build-apk.yml)

<p align="center">
  An offline-first, real-time multi-device business ledger web &amp; Android application for tracking customer credit (<b>Udhaar / You Gave</b>), payments (<b>Jama / You Got</b>), running balances, instant PDF statements, and full party lifecycle management.
</p>

[Preview Screens](#-app-preview) •
[Key Features](#-key-features) •
[Multi-Device Sync](#-multi-device-sync-architecture) •
[Quick Start](#-quick-start) •
[Download Android APK](#-releases--android-apk)

</div>

---

## 📱 App Preview

<div align="center">
  <img src="./docs/images/app-screens.svg" alt="Digital Khata Screens Preview" width="100%" />
</div>

---

## 🌟 Key Features

### 1. 🔄 Real-Time Multi-Device Sync (Same Username & Password)
- Sign in on your phone, tablet, or desktop using the **exact same Username/Email & Password** via **Firebase Authentication**.
- Every customer, transaction, edit, and deletion syncs automatically in real time through **Cloud Firestore** (`users/{uid}/...`).
- **Offline-First Outbox**: Works seamlessly without internet using **Dexie.js (IndexedDB v3)** and automatically flushes queued changes when connectivity returns.
- **Tombstone Deletions & Account Isolation**: Deleted records never resurrect on other devices, and logging out/switching accounts never mixes local data.

### 2. 👥 Customer / Party Profiles & Full Profile Removal
- Create, search, and edit unlimited party profiles with shop location and business notes.
- **Live Running Balance**: Automatically computes running debit/credit balances after every transaction.
- **Remove Full Profile**: Safely delete an entire customer profile along with all of its transactions (with confirmation count) from either the Profile header or the Edit Party modal—synced across all devices.

### 3. 📅 Date-Wise Daily Activity Feed & Net Position Card
- High-contrast **Net Ledger Position** summary showing `(-) Total GAVE (उधार दिया)`, `(+) Total GOT (जमा / मिला)`, and an interactive credit/debit ratio bar.
- Filter transactions by **All Dates**, **Today**, **Yesterday**, **Pick Date**, **Pending Recovery**, or **Vendors Payable**, plus Newest/Oldest sorting and instant search.

### 4. 📄 Instant PDF Statements (Customer & Daily Day-Book)
- **Customer Statement PDF**: Formal A4 ledger table with debit, credit, running balance, and signature footer.
- **Daily Day-Book PDF**: Export a complete summary of all parties and transactions for any selected date.
- Powered by `jsPDF` + `jspdf-autotable`, supporting direct download on Web and native share sheets on Android (`@capacitor/filesystem` + `@capacitor/share`).

### 5. 💬 1-Click Payment Reminders & JSON Backup/Restore
- Auto-generate formatted balance reminders ready to copy and send on WhatsApp or SMS.
- Export or restore full `.json` ledger backups anytime in **Settings** (restores automatically sync to your cloud account).

---

## 🧠 Multi-Device Sync Architecture

<div align="center">
  <img src="./docs/images/sync-flow.svg" alt="Multi-Device Sync Architecture" width="100%" />
</div>

- **UID-Scoped Storage**: All local Dexie records carry `ownerUid`, `syncState` (`pending` | `synced`), `updatedAt`, and `deletedAt`.
- **Batch Cloud Writes**: Pending mutations are committed in atomic Firestore batches and marked `synced` only after confirmation.
- **Collision-Resistant IDs**: Monotonic safe-integer IDs prevent overwrites across rapid imports and multi-device edits.

<details>
<summary><b>View Required Firestore Security Rules</b></summary>

```javascript
rules_version = '2';

service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId}/{document=**} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
  }
}
```

</details>

---

## 🛠 Tech Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend** | [React 19](https://react.dev/) + [Vite 6](https://vite.dev/) | Fast reactive UI with instant HMR and production bundling |
| **Language** | [TypeScript 5.7](https://www.typescriptlang.org/) | Strict type safety across ledger math and sync models |
| **Styling** | [Tailwind CSS 3.4](https://tailwindcss.com/) | Dark OLED mobile-first design with safe-area support |
| **Local DB** | [Dexie.js 4](https://dexie.org/) (IndexedDB) | Offline-first persistence, pending queue, and reactive queries |
| **Auth & Cloud** | [Firebase 12](https://firebase.google.com/) | Email/Username + Password Auth & Firestore 2-way sync |
| **PDF Engine** | `jsPDF` + `jspdf-autotable` | Vector A4 Customer Ledger & Daily Day-Book PDF export |
| **Mobile Wrapper** | [Capacitor 8](https://capacitorjs.com/) | Native Android WebView bridge, Filesystem, Share & APK |
| **CI/CD** | [GitHub Actions](https://github.com/features/actions) | Automated Android Debug APK builds & GitHub Releases |

---

## 🚀 Quick Start

### Prerequisites
- Node.js `v20+` or `v22+`
- A Firebase project with **Authentication (Email/Password)** and **Cloud Firestore** enabled

### Local Development
```bash
# 1. Clone the repository
git clone https://github.com/Yug-dev0/DigiTal-Khata.git
cd DigiTal-Khata

# 2. Install dependencies
npm install

# 3. Configure Firebase in src/db/firebase.ts (if using your own Firebase project)

# 4. Start development server
npm run dev
```

### Production Build & Android Sync
```bash
npm run build
npx cap sync android
```

---

## 📦 Releases & Android APK

Pre-built Android APKs are published automatically on every push to `main` via GitHub Actions:

👉 **[Download Latest Android APK from Releases](https://github.com/Yug-dev0/DigiTal-Khata/releases/latest)**

1. Open the **Latest Release** page and download `app-debug.apk` from **Assets**.
2. Install the APK on your Android phone (allow *Install unknown apps* if prompted).
3. Sign in with the same **Username/Email & Password** you use on Web—your ledger syncs automatically.

---

## 📂 Project Structure

```text
DigiTal-Khata/
├── .github/
│   └── workflows/
│       └── build-apk.yml              # Automated APK build & GitHub Release publisher
├── android/                           # Native Capacitor Android project
├── docs/
│   └── images/
│       ├── hero-banner.svg            # README hero visual
│       ├── app-screens.svg            # App screens showcase
│       └── sync-flow.svg              # Multi-device sync diagram
├── public/
│   └── manifest.json                  # Web App Manifest
├── src/
│   ├── components/
│   │   ├── AddCustomerModal.tsx       # Create / Edit / Remove customer profile modal
│   │   ├── CustomerProfileView.tsx    # Party ledger, PDF export, reminders & delete
│   │   ├── Dashboard.tsx              # Daily feed, net position, reports & settings
│   │   ├── LoginPage.tsx              # Firebase Auth Sign In / Create Account screen
│   │   └── TransactionModal.tsx       # ₹ Gave / ₹ Got entry & edit modal
│   ├── db/
│   │   ├── database.ts                # Dexie v3 schema, ID generator & local date helpers
│   │   ├── firebase.ts                # Firebase Auth, Firestore batch push & real-time sync
│   │   └── index.ts                   # Synced CRUD operations & JSON backup/restore
│   ├── utils/
│   │   └── pdfGenerator.ts            # Customer & Day-Book PDF generator
│   ├── App.tsx                        # Auth state shell & modal orchestration
│   ├── index.css                      # Tailwind & OLED dark styling
│   └── main.tsx                       # React entrypoint
├── capacitor.config.json
├── package.json
└── vite.config.ts
```

---

## 📄 License

This project is open source under the [MIT License](LICENSE).
