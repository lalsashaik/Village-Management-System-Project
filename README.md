# VMS-PORTAL — Mana Ooru (Citizen Connect)

**One Platform. Every Village. Every Citizen.**

VMS-PORTAL (**Village Management System — Andhra Pradesh**, branded publicly as **మన ఊరు / Mana Ooru**) is a centralized digital governance, citizen information, and service-delivery web platform built for **Andhra Pradesh** across the **District → Mandal → Gram Panchayat / Village** administrative hierarchy.

---

## Table of Contents

- [Key Capabilities](#key-capabilities)
- [Technology Stack](#technology-stack)
- [Architecture Overview](#architecture-overview)
- [Project Folder Structure](#project-folder-structure)
- [Employee Portal Roles & RBAC](#employee-portal-roles--rbac)
- [Environment Setup](#environment-setup)
- [Running Locally & Deployment](#running-locally--deployment)
- [Firebase & Google Drive Notes](#firebase--google-drive-notes)
- [Routes Reference](#routes-reference)

---

## Key Capabilities

### 1. Public Citizen Portal (`Mana Ooru`)
- **Fixed Andhra Pradesh Gateway (`/public`)**: Animated gateway landing page with dependent, portaled searchable **District → Mandal → Panchayat** dropdowns backed by Firebase Realtime Database (`firebase/database`) and persisted selection.
- **Panchayat Public Homepage (`/public/:districtId/:mandalId/:panchayatId`)**:
  - Sticky responsive header and navigation menu (converting cleanly to a collapsible sidebar on mobile screens) with **EN ↔ తె** bilingual switcher, Telugu activation notice, active District/Mandal/Village title, and State Executive cards.
  - Real-time RTDB listeners keeping updates synchronized on the Public Portal automatically without requiring manual page refreshes.
  - **Hero Image Carousel**, **Live Scrolling Ticker Ribbon**, **Announcements Split Card** (vertical scrolling feed with inline `NEW` badge & highlights panel), **Quick Access Cards** (including **Banner Display Request**), **Photo Highlights Gallery** (latest 5 items on homepage, full filterable gallery at `/gallery`), and **Panchayat Overview & Interactive Map** with contact details.
- **Citizen Services Hub (`/services`)**:
  1. **Certificate / Service Request**: Dynamic catalog with Aadhaar/Guardian validation, custom reference tracking IDs, and acknowledgement downloads.
  2. **Advertisement / Banner Display Permission**: Bilingual English + Telugu application form (with auto-transliteration/translation and editable Telugu spellings), Level-1 Verifier cash fee collection & auto receipt ID (`RCPT/...`), and Secretary approval generating an A4 QR-verified Telugu Permission Slip PDF.
  3. **Track Application**: Real-time visual status tracking across service requests, certificate applications, advertisement permissions, complaints, and appointments.
  4. **Register Complaint**: Gram Panchayat grievance submission (directly reachable from Public Grievances quick actions) and **Book an Appointment** / **Feedback** workflows.
  5. **Verify Certificate QR & Departmental Services**: QR/certificate verification and official Andhra Pradesh / Central citizen portal links (`swarnapanchayat`, `ap.gov.in`, `meebhoomi`, `pgrs`, etc.).
- **Village Facilities & Education Hub (`/facilities`)**:
  - Categorized village infrastructure directory covering **Schools & Education** (with photo carousels & libraries), **Water Resources** (village ponds/tanks, OHSR, CPWS/PWS), **Agriculture**, **Horticulture**, **Animal Husbandry**, **Health & Sanitation**, **Infrastructure**, **Transportation** (marking `In Village` vs `Nearest Nearby` bus stands, railway stations, and airports), **Banking & ATMs** (with IFSC/MICR details), and **Other Facilities**.
  - Unboxed responsive section headers with expandable search & category filter popovers and history-aware scroll restoration.
- **Government Schemes (`/schemes`), Downloads (`/downloads`), & Announcements (`/announcements`)**:
  - Unified announcements & events directory alongside downloadable forms and welfare scheme catalogs.
- **Administration (`/administration`) & Staff Profiles (`/staff`)**:
  - **Current Administration** (Executive, MP, MLA, District, Mandal, Sarpanch, Upa-Sarpanch, Secretary, Elected Ward Members) alongside **Historical Lists** (**Chief Ministers**, **Panchayat Raj Ministers**, and **Village Sarpanchs** loaded dynamically from Firebase RTDB).
  - **Panchayat Staff** & **Sachivalayam Staff** directories with privacy filtering (never exposing internal IDs/Aadhaar publicly).
- **About Section**:
  - **About Panchayat (`/about-panchayat`)**: Bilingual village profile synced with editable About Panchayat data and live Local Administration & Assembly/Parliamentary constituency mappings.
  - **About Mana Ooru Portal (`/about-portal`)** & **About Web Team (`/web-team`)**.

### 2. Employee Portal (`/portal/login`, `/portal/dashboard`)
- **Dual Identifier Sign-In & 6-Digit SMTP OTP Reset**:
  - Sign in using a **9-digit User ID** (`26...`, resolved via Firebase RTDB `employeeNumbers` or `/api/auth/resolve-identifier`) or Official Email via Firebase Authentication.
  - Built-in **Forgot Password** modal supporting 6-digit email OTP verification via Gmail SMTP (`nodemailer`) and 1-hour inactivity auto-logout.
- **Hybrid Direct RTDB + Express API Support**:
  - When deployed to static Firebase Hosting (`https://vms-ap.web.app`), Employee Portal dashboards, verifications, facilities, editorial records, administration, certificates, advertisement workflows, synced Drive file indexes, and directory views automatically fall back to **Firebase RTDB** (`src/services/employeeRtdbFallback.js`) backed by authenticated employee RTDB rules (`database/database.rules.json`).
  - Connecting the Express API (`localhost:5001` or Render via `render.yaml` + `VITE_API_BASE_URL`) unlocks full server-side **Google Drive binary uploads/OAuth**, **PDFKit/QR certificate & banner permission slip generation**, **6-digit SMTP OTP mail**, and **Firebase Admin user provisioning**.
- **Role-Based Sidebar Workspace**:
  - **Dashboard & Overview**, **Notifications / Announcements**, **Events**, **Services & Approvals** (Certificates, Verifications & Approvals, Advertisement Permissions), **Facilities** (multi-photo uploads & bilingual editing), **Web Management & Editable About Panchayat**, **Administration & Staff Management**, **Location & Constituency Mapping**, **Reports & Analytics Export** (CSV / Excel / Print), **Data Storage (`VMS-AP` Google Drive Index)**, and **Profile Settings**.

---

## Technology Stack

- **Frontend**: React 19, Vite 8, Tailwind CSS v4, React Router DOM 7, Lucide React
- **Backend API**: Node.js, Express 5, Multer, PDFKit, QRCode, Nodemailer
- **Database & Auth**: Firebase Authentication & Firebase Realtime Database (`firebase`, `firebase-admin`)
- **File & Media Storage**: Google Drive API v3 (`googleapis`) with server-side OAuth 2.0 / Service Account support
- **Hosting & Blueprints**: Firebase Hosting + RTDB (`firebase.json`) and Render Web Service blueprint (`render.yaml`)

---

## Architecture Overview

```
Browser (React + Vite)
   │
   ├── Firebase Web SDK (Auth + Real-Time Listeners + Employee RTDB Fallback)
   └── /api/* (or VITE_API_BASE_URL/api/*) ──▶ Express Backend (Port 5001 / Render)
                                                ├── Firebase Admin SDK (RBAC + User Provisioning)
                                                ├── Nodemailer (6-Digit OTP & Security Alerts)
                                                ├── PDFKit + QRCode (Telugu Permission Slips & Certificates)
                                                └── Google Drive API v3 (VMS-AP/<District>/<Mandal>/<Village>/...)
                                                       └── vms/driveConnectionMeta (Non-secret RTDB Sync Status)
```

---

## Project Folder Structure

```
VMS_Portal/
├── database/                   # Firebase RTDB security rules (`database.rules.json`)
├── public/                     # Static icons, manifest & favicons
├── scripts/
│   ├── dev.mjs                 # Combined launcher for Express API + Vite dev server
│   └── provisionEmployee.mjs   # CLI helper to provision/upgrade employees
├── server/
│   ├── config/                 # env loader, Firebase Admin SDK init, RBAC role matrix, signing
│   ├── data/                   # Verified baseline datasets
│   ├── middleware/             # Firebase ID token verification & employee profile hydration
│   ├── routes/                 # REST endpoints (drive, employee, portal, certificates, advertisements, content, admin)
│   ├── services/               # Business logic for Drive, PDFs, Certificates, Ads, Web Mgmt, Admin, Mail/OTP
│   └── index.js                # Express app bootstrap
├── src/
│   ├── assets/                 # Logos, AP map, developer portrait, village SVGs, placeholders
│   ├── components/
│   │   ├── common/             # Button, Loading, SectionHeaderBar, CompactSearchFilterBar, FacilityPhotoCarousel
│   │   ├── employee/           # Role dashboards, Facilities, Advertisement, Certificate, Web Mgmt & Admin panels
│   │   ├── gateway/            # Animated Andhra Pradesh backdrop
│   │   ├── layout/             # PublicHeader, PublicFooter, MainLayout, PanchayatPortalLayout
│   │   ├── location/           # Portaled searchable District -> Mandal -> Panchayat selectors
│   │   ├── navigation/         # EN/Te LanguageSelector & sticky navigation
│   │   ├── panchayat/          # PanchayatHeader, Hero, Carousel, Gallery, Notifications, Overview
│   │   ├── services/           # Citizen service forms, Banner permission form, Certificate/Complaint tracking
│   │   └── ui/                 # Feature, Department & Notification cards
│   ├── config/                 # Firebase client config, app metadata, role metadata
│   ├── context/                # LanguageContext, EmployeeAuthContext, FeedbackContext
│   ├── data/                   # Static navigation & Telugu glossaries
│   ├── hooks/                  # Location selection, auto-translate, scroll history & reveal hooks
│   ├── pages/
│   │   ├── employee/           # EmployeeLoginPage & EmployeeDrivePage workspace
│   │   └── public/             # Home, PanchayatPortal, Services, Schemes, Facilities, Gallery, Downloads, About, WebTeam
│   ├── routes/                 # AppRoutes.jsx
│   ├── services/               # API clients + direct Firebase RTDB employee/public services
│   ├── styles/                 # Tailwind v4 styles & Telugu typography
│   └── utils/                  # Scroll history, Drive media URLs & English->Telugu translator
├── .env.example                # Environment variable template
├── firebase.json               # Firebase Hosting & Database configuration
├── render.yaml                 # Render Web Service blueprint for Express API
├── index.html
├── package.json
└── vite.config.js
```

---

## Employee Portal Roles & RBAC

| Role Key | Label | Scope Level | Web Management | Certificates & Ad Permissions |
|---|---|---|---|---|
| `super_admin` | Super Admin | State (All AP) | Full Access | Catalog Config, View & Issue |
| `district_manager` | District Manager | Assigned District | District & Below | — |
| `mandal_manager` | Mandal Manager | Assigned Mandal | Mandal & Below | — |
| `secretary` | Panchayat Secretary | Assigned Village | Facilities & Notices | Final Approval & Issuance |
| `verifier` | Verifier | Assigned Village | Village Content & About | Level-1 Verification & Fee Receipt |
| `computer_operator` | Computer Operator | Assigned Village | Village Content & About | Draft & Entry |
| `digital_assistant` | Digital Assistant | Assigned Village | Village Content & About | Draft & Requests |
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
   Configure the variables inside `.env`:
   - `VITE_FIREBASE_*`: Public Firebase Web SDK configuration for `vms-ap`.
   - `VITE_API_BASE_URL`: Optional deployed Express API origin (leave empty in local dev to use Vite's `/api` proxy).
   - `FIREBASE_DATABASE_URL` & `GOOGLE_APPLICATION_CREDENTIALS` *(or `FIREBASE_SERVICE_ACCOUNT_JSON`)*: Firebase Admin SDK configuration (**never commit private key JSONs**).
   - `VMS_DRIVE_ROOT_FOLDER_ID`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`: Server-side Google Drive OAuth 2.0 credentials.
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM_EMAIL`: Gmail/SMTP configuration for password reset OTP alerts.

---

## Running Locally & Deployment

### Local Development
Start both the Express API server (`http://localhost:5001`) and the Vite frontend (`http://localhost:5173`):

```bash
npm run dev
```

Other scripts:
```bash
npm run dev:client         # Run Vite frontend only
npm run server             # Run Express API server only
npm run build              # Build production bundle into dist/
npm run provision-employee # Provision or update an employee / Super Admin role
```

### Firebase Hosting & RTDB Rules Deploy
```bash
npm run build
firebase deploy --only database,hosting --project vms-ap
```

### Optional Node Backend Deploy (Render)
Use the included `render.yaml` blueprint to host `server/index.js` (`vms-ap-api`), configure the `sync: false` secrets in the Render dashboard, and set `VITE_API_BASE_URL` in `.env` before rebuilding and deploying the frontend to enable live server-side Google Drive uploads, PDFKit generation, and OTP emails in production.

---

## Firebase & Google Drive Notes

- `.gitignore` excludes `.env`, `*firebase-adminsdk*.json`, `serviceAccountKey*.json`, `server/.drive-oauth-tokens.json`, `node_modules/`, and `dist/`.
- `systemConfig` (`driveOAuthTokens`, SMTP config) remains completely locked (`".read": false, ".write": false` for clients). Only non-secret Drive status (`vms/driveConnectionMeta`) and scoped operational nodes are accessible to authenticated active employees.
- On first OAuth setup, sign in as Super Admin at `/portal/data-storage` on a live backend (`npm run dev` or Render) to connect the site-wide Google Drive account.

---

## Routes Reference

### Public Portal
- `/public` — Animated AP Gateway & District/Mandal/Panchayat Selector
- `/public/:districtId/:mandalId/:panchayatId` — Village / Gram Panchayat Homepage
- `/public/:districtId/:mandalId/:panchayatId/services` — Citizen Services Hub (Certificates, Banner Display Request, Tracking, Complaints, Appointments, Feedback)
- `/public/:districtId/:mandalId/:panchayatId/schemes` — Government Schemes
- `/public/:districtId/:mandalId/:panchayatId/downloads` — Downloads & Circulars
- `/public/:districtId/:mandalId/:panchayatId/announcements` — Announcements & Events
- `/public/:districtId/:mandalId/:panchayatId/administration` — Administration & Tenure History
- `/public/:districtId/:mandalId/:panchayatId/staff` — Panchayat & Sachivalayam Staff Profiles
- `/public/:districtId/:mandalId/:panchayatId/facilities` — Schools, Education, Water Resources, Agriculture, Health, Infrastructure, Transportation, Banking & Other Facilities
- `/public/:districtId/:mandalId/:panchayatId/gallery` — Village Photo Gallery
- `/public/:districtId/:mandalId/:panchayatId/about-panchayat` — Detailed About Panchayat Profile
- `/public/:districtId/:mandalId/:panchayatId/about-portal` — About Mana Ooru Portal
- `/public/:districtId/:mandalId/:panchayatId/web-team` — About Web Team

### Employee Portal
- `/portal` & `/portal/login` — Employee Sign In (9-digit User ID / Email + 6-digit OTP Reset)
- `/portal/dashboard` — Role Dashboard Overview
- `/portal/homepage-management` — Web Management & Editable About Panchayat
- `/portal/services` & `/portal/certificates` — Certificate & Advertisement Service Management
- `/portal/verifications` — Verifications & Approvals Queue
- `/portal/facilities` — Facilities & Schools Management
- `/portal/announcements-news` & `/portal/events` — Announcements & Events
- `/portal/administration-management` — Administration & Staff Management
- `/portal/citizen-village-data` — Citizen & Village Data Modules
- `/portal/location-mapping` — District/Mandal/Panchayat/Constituency Mapping
- `/portal/employees-transfers` — Employees & Transfers
- `/portal/reports-export` — Reports & Analytics Export
- `/portal/notifications` — Portal Notifications
- `/portal/data-storage` — `VMS-AP` Google Drive Index & Audit Logs
- `/portal/profile-settings` — Employee Profile Settings

---

## Credits

Designed and developed by **Shaik Lalsa** (B.Tech ECE, NIT Andhra Pradesh — Vadalakunta, Gopalapuram Mandal, East Godavari District).
