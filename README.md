# VMS-PORTAL — Mana Ooru (Citizen Connect)

**One Platform. Every Village. Every Citizen.**

VMS-PORTAL (**Village Management System — Andhra Pradesh**, branded publicly as **మన ఊరు / Mana Ooru**) is a centralized digital governance, citizen information, and service-delivery web application built exclusively for **Andhra Pradesh** across the full **District → Mandal → Gram Panchayat / Village** administrative hierarchy.

---

## Table of Contents

- [Key Capabilities](#key-capabilities)
- [Technology Stack](#technology-stack)
- [Architecture Overview](#architecture-overview)
- [Project Folder Structure](#project-folder-structure)
- [Employee Portal Roles & RBAC](#employee-portal-roles--rbac)
- [Environment Setup](#environment-setup)
- [Running Locally](#running-locally)
- [Firebase & Google Drive Notes](#firebase--google-drive-notes)
- [Default Routes](#default-routes)

---

## Key Capabilities

### 1. Public Citizen Portal (`Mana Ooru`)
- **Fixed Andhra Pradesh Gateway (`/public`, `/public/explore`)**: Animated cultural landing page with dependent **District → Mandal → Gram Panchayat** selectors backed by Firebase Realtime Database and persisted browser selection.
- **Panchayat Public Homepage (`/public/portal/:districtId/:mandalId/:panchayatId`)**:
  - Header featuring official **Andhra Pradesh** branding, English ↔ తెలుగు (`Telugu`) bilingual toggle (static verified dictionary + dynamic translation), active District/Mandal/Village subtitle, and desktop CM / Deputy CM cards.
  - Split Hero section with an interactive **Image Carousel** (supporting `Fit`, `Fill`, and `Auto` frame modes), **Village Overview** summary card (Secretariat Code, Postal Code, Office Hours), and live **Scrolling Announcement Ribbon**.
  - **Latest Notifications & Updates**, **Quick Access Services**, **Dedicated Village Photo Gallery** (strictly separated from carousel-only uploads), **Panchayat Overview** (with Assembly & Parliamentary constituency mappings), and **Important Contacts & Office Map**.
- **Citizen Services (`/services`)**: Card-first hub covering:
  1. **Service Request**: Dynamic catalog of Certificates & Public Services with Aadhaar/Guardian validation, custom reference numbers (`SRDDMMVVYYMMDDxx`), and downloadable PDF acknowledgements.
  2. **Track Application**: Real-time tracking across citizen requests, complaints, appointments, and feedback.
  3. **Register Complaint**: Gram Panchayat grievance intake with tracking IDs.
  4. **Verify Certificate QR**: Public verification of issued certificates by certificate number or QR parameter.
  5. **Book an Appointment**: Office scheduling with Panchayat officials and Secretariat staff.
  6. **Feedback Submission**: Citizen ratings and suggestions with acknowledgement receipts.
  7. **Departmental Services**: Directory of official Andhra Pradesh & Central Government citizen portals (`ap.gov.in`, `apseva`, `swarnapanchayat`, `meebhoomi`, `pgrs`, etc.) with compact search and **Filter** popover controls.
- **Government Schemes (`/schemes`) & Unified Announcements (`/announcements`)**:
  - Searchable catalogs with compact **Filter** dropdown buttons (eliminating multi-row filter chip clutter).
  - Unified **Announcements** page combining published **Announcements** and **News & Events** chronologically.
- **Administration Directory (`/administration`)**:
  - Card-first navigation distinguishing **Current Administration (with official portraits)** from **Historical Tenure Lists (chronological tables without photos)**:
    - *Current Administration*: **Higher Administration** (State Executive, MP, MLA), **District Level Administration**, **Mandal Level Administration** (empty District/Mandal cards automatically hidden), and **Village Level Administration** (Governing Body & Elected Ward Members).
    - *Historical Lists*: **List of Chief Ministers** (1953–Present), **List of Panchayat Raj Ministers**, and **List of Village Sarpanchs**.
- **Staff Profiles (`/staff`)**: Card-first directory separating **Panchayat Staff** and **Sachivalayam (Village Secretariat) Staff**, automatically stripping sensitive fields (`aadhaarNumber`, encrypted identity mappings) before public delivery.

### 2. Employee Portal (`/employee/login`, `/employee/dashboard`)
- **Dual Identifier Sign-In**: Login using official email or 9-digit Employee ID (`26...`) backed by Firebase Authentication & RTDB mapping.
- **Role-Based Dashboards & Verification Workflows**:
  - **Two-Level Certificate Approval Workflow**: `Citizen Request / Operator Draft → Verifier Level-1 Review → Panchayat Secretary Final Approval → QR-Enabled PDF Certificate Generation`.
  - **Web Management (`Homepage Configuration`, `Village Gallery`, `Facilities & Contacts`)**: Cascading `State → District → Mandal → Village` publishing with support for reusing existing **Village Gallery** photos in the **Image Carousel** without re-uploading to Google Drive.
  - **Administration Management**: Manage current officials (with direct Drive portrait upload) as well as historical CM, Panchayat Raj Minister, and Village Sarpanch registers.
  - **Announcements, News & Events Editorial Workflow**: Draft, verify, approve, publish, and archive notices with Drive attachments.
  - **Location & Constituency Mapping**: Manage District/Mandal/Village/Panchayat hierarchies and Assembly/Parliamentary mappings.
  - **Employee Directory & Transfers**: Provision employees, manage role/location scope, and execute office transfers using permanent 9-digit Employee IDs.
  - **Analytics & Reports**: Scope-filtered live statistics and CSV/print reporting.

---

## Technology Stack

- **Frontend**: React 19, Vite 8, Tailwind CSS v4, React Router DOM 7, Lucide React
- **Backend API**: Node.js, Express 5, Multer, PDFKit, QRCode
- **Database & Auth**: Firebase Authentication & Firebase Realtime Database (`firebase`, `firebase-admin`)
- **File & Media Storage**: Google Drive API v3 (`googleapis`) with server-side OAuth 2.0 / Service Account support

---

## Architecture Overview

```
Browser (React + Vite)
   │
   ├── Direct Firebase Client SDK (Public geography & cached portal reads)
   └── /api/* ──▶ Express Backend (Port 5001)
                     ├── Firebase Admin SDK (RTDB & Auth Token Verification + RBAC)
                     ├── PDFKit + QRCode (Citizen Acknowledgements & Certificates)
                     └── Google Drive API v3 (VMS-AP/<District>/<Mandal>/<Village>/...)
                            └── appProperties: { visibility: 'public' | 'internal', module }
```

- **Direct Drive Media Delivery**: Official public assets and internal employee profile photos are tagged via Google Drive `appProperties` and streamed through `/api/drive/public/media/:fileId` and signed `/api/drive/employee-media/:fileId` endpoints without persisting redundant `driveFiles`, `driveFolders`, or `fileAuditLogs` metadata trees in RTDB for web management, administration, and profile uploads.
- **No Unapproved Data Exposure**: Public APIs sanitize all records server-side so Aadhaar numbers, encrypted IDs, and internal audit logs never leave the backend.

---

## Project Folder Structure

```
VMS_Portal/
├── database/                   # Firebase RTDB security rules & schema documentation
├── public/                     # Static icons & favicons
├── scripts/
│   ├── dev.mjs                 # Combined launcher for Express API + Vite dev server
│   └── provisionEmployee.mjs   # CLI helper to provision/upgrade employees (e.g., Super Admin)
├── server/
│   ├── config/                 # env loader, Firebase Admin SDK init, RBAC role matrix, signing
│   ├── data/                   # Verified historical baseline datasets (AP CMs & PR Ministers)
│   ├── middleware/             # Firebase ID token verification & employee profile hydration
│   ├── routes/                 # REST endpoints (drive, employee, portal, certificates, content, admin)
│   ├── services/               # Business logic for Drive, Certificates, Web Mgmt, Admin, Analytics
│   └── index.js                # Express app bootstrap
├── src/
│   ├── assets/                 # Logos, AP map, village backdrop SVG, placeholders
│   ├── components/
│   │   ├── common/             # Button, Loading (AP circular loader), CategoryFilterButton, Reveal
│   │   ├── employee/           # Role dashboards, Web Management, Certificate & Admin panels
│   │   ├── gateway/            # Animated Andhra Pradesh backdrop
│   │   ├── layout/             # PublicHeader, PublicFooter, MainLayout, PanchayatPortalLayout
│   │   ├── location/           # Dependent District -> Mandal -> Panchayat dropdown selectors
│   │   ├── navigation/         # LanguageSelector & MainNavigation
│   │   ├── panchayat/          # PanchayatHeader, Hero, Carousel, Gallery, Notifications, Overview
│   │   ├── services/           # Catalog cards, detail modals, filter bars
│   │   └── ui/                 # Feature, Department & Notification cards
│   ├── config/                 # Firebase client config, app metadata, role metadata
│   ├── context/                # LanguageContext & EmployeeAuthContext
│   ├── data/                   # Static navigation & seeded catalog helpers
│   ├── hooks/                  # Location selection, auto-translate, portal loader, reveal hooks
│   ├── pages/
│   │   ├── employee/           # EmployeeLoginPage & EmployeeDrivePage workspace
│   │   └── public/             # Home, Explore, PanchayatPortal, Services, Schemes, Announcements, Admin, Staff
│   ├── routes/                 # AppRoutes.jsx
│   ├── services/               # API clients & Firebase RTDB service wrappers
│   ├── styles/                 # Tailwind v4 global styles & Telugu fonts
│   └── utils/                  # Scroll helpers & English->Telugu translator
├── .env.example                # Environment variable template
├── index.html
├── package.json
└── vite.config.js
```

---

## Employee Portal Roles & RBAC

| Role Key | Label | Scope Level | Web Management | Certificates Workflow |
|---|---|---|---|---|
| `super_admin` | Super Admin | State (All AP) | Full Access | View & Catalog Mgmt |
| `district_manager` | District Manager | Assigned District | District & Below | — |
| `mandal_manager` | Mandal Manager | Assigned Mandal | Mandal & Below | — |
| `secretary` | Panchayat Secretary | Assigned Village | — | Final Approval & Issue |
| `verifier` | Verifier | Assigned Village | Village Content | Level-1 Verification |
| `computer_operator` | Computer Operator | Assigned Village | Village Content | Draft & Entry |
| `digital_assistant` | Digital Assistant | Assigned Village | — | Draft & Requests |
| `welfare_assistant` | Welfare Assistant | Assigned Village | — | — |
| `agriculture_assistant` | Agriculture Assistant | Assigned Village | — | — |
| `animal_husbandry_assistant` | Animal Husbandry Assistant | Assigned Village | — | — |
| `village_surveyor` | Village Surveyor | Assigned Village | — | — |

---

## Environment Setup

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Create `.env` from template**:
   ```bash
   cp .env.example .env
   ```
   Configure the following variables inside `.env`:
   - `VITE_FIREBASE_*`: Public Firebase Web SDK configuration for your `vms-ap` project.
   - `FIREBASE_DATABASE_URL`: Realtime Database URL.
   - `GOOGLE_APPLICATION_CREDENTIALS` *(or `FIREBASE_SERVICE_ACCOUNT_JSON`)*: Path or JSON string for your Firebase Admin SDK service account (**never commit this key**).
   - `VMS_DRIVE_ROOT_FOLDER_ID`: Root Google Drive folder ID for `VMS-AP`.
   - `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`: Server-side Google Drive OAuth 2.0 credentials (configured in Google Cloud Console).

---

## Running Locally

Start both the Express API server (`http://localhost:5001`) and the Vite frontend (`http://localhost:5173`) together:

```bash
npm run dev
```

Other available scripts:

```bash
# Run frontend only
npm run dev:client

# Run backend API server only
npm run server

# Build production bundle into dist/
npm run build

# Provision or update an employee / Super Admin role
npm run provision-employee
```

---

## Firebase & Google Drive Notes

- `.gitignore` excludes `.env`, `*firebase-adminsdk*.json`, `serviceAccountKey*.json`, `server/.drive-oauth-tokens.json`, `node_modules/`, and `dist/`.
- Review `database/database.rules.json` and merge rules selectively in the Firebase Console rather than overwriting existing production RTDB trees.
- On first OAuth setup, sign in as Super Admin at `/employee/dashboard` → **Data Storage** to connect the site-wide Google Drive account (stored server-side in `server/.drive-oauth-tokens.json` or `GOOGLE_DRIVE_REFRESH_TOKEN`).

---

## Default Routes

- `/public` & `/public/explore` — Animated AP Gateway & Location Selector
- `/public/portal/:districtId/:mandalId/:panchayatId` — Village / Panchayat Homepage
- `/public/portal/:districtId/:mandalId/:panchayatId/services` — Citizen Services Hub
- `/public/portal/:districtId/:mandalId/:panchayatId/schemes` — Government Schemes
- `/public/portal/:districtId/:mandalId/:panchayatId/announcements` — Announcements & News
- `/public/portal/:districtId/:mandalId/:panchayatId/administration` — Administration Directory
- `/public/portal/:districtId/:mandalId/:panchayatId/staff` — Staff Profiles
- `/employee/login` — Employee Sign In
- `/employee/dashboard` — Role-Based Employee Workspace
