# Flax Couriers — Operations Portal

A premium, responsive courier-management portal for **Flax Couriers**, built with React + Vite + Tailwind CSS, Firebase Authentication, and Cloud Firestore.

## Run it

```bash
npm install
npm run dev
```

Open the URL Vite prints (default `http://localhost:5173`). Configure the Firebase web app values in the root `.env` file using the `VITE_FIREBASE_*` variable names read by `src/firebase/firebase.js`. These are public client configuration values, not server secrets. Keep `.env` local.

## Build for production

```bash
npm run build
npm run preview
```

## Project structure

```
src/
  App.jsx                 → auth state + page router + shell layout
  main.jsx                → React entry point
  index.css                → Tailwind directives + global styles
  lib/constants.js        → brand colors, nav config, shared class strings
  data/sampleData.js      → mock data (shipments, customers, COD, etc.)
  components/
    ui/                   → Button, Card, Badge, Field, TableShell
    layout/               → Sidebar, Topbar
  pages/
    LoginPage.jsx
    Dashboard.jsx
    ShipmentsPage.jsx
    CreateShipment.jsx
    BulkBooking.jsx
    TrackShipment.jsx
    PickupsPage.jsx
    CustomersPage.jsx
    CODPage.jsx
    Invoices.jsx
    Reports.jsx
    ApiIntegration.jsx
    SupportTickets.jsx
    SettingsPage.jsx
    ProfilePage.jsx
```

## Brand tokens (`src/lib/constants.js` / `tailwind.config.js`)

- Navy `#0A2342` — structure (sidebar, headers, dark cards)
- Yellow `#F4C430` — actions, highlights, active states
- Light Gray `#F8F9FA`, Dark Gray `#374151`

## Firebase setup and deployment

The admin portal and shipper portal use Firebase Authentication and Cloud Firestore. Configure the web app in the root `.env`, select the same Firebase project with `firebase use <project-id>`, and install the callable-function dependencies:

```bash
npm install
npm --prefix functions install
```

Copy `functions/.env.example` to `functions/.env.<project-id>` and set the project-specific values. The Firebase web API key is public; keep it in sync with `VITE_FIREBASE_API_KEY`. Set the courier API key separately as a Firebase Secret:

```bash
firebase functions:secrets:set COURIER_API_KEY
```

The default admin allowlist is `ops@flaxcouriers.com,admin@flaxcouriers.com`. Keep the admin list in `firestore.rules` and any intended admin account changes in sync. `COURIER_ADMIN_EMAILS` independently controls access to the courier-provider callable.

The admin shipper directory provides a read-only portal preview. It keeps the admin signed in and does not create a shipper Auth session or require an impersonation function. Shipper account-number login and the courier integration still use callable functions.

Review `firestore.rules` against the project's existing rules and test with the Firebase Emulator Suite before deployment. Deploying these rules replaces the project's current Firestore rules:

```bash
firebase deploy --only firestore:rules,functions
```

Firebase Functions deployment requires billing to be enabled on the project.

## Courier provider API

The API Integration page calls the provider through the `courierApi` Firebase callable function. The provider API key is stored as a Firebase Secret and is never sent to the browser. The callable currently supports booking, destination lookup, tracking, charges, address labels, booking cancellation, advice, statuses, and service types.

The admin console maps to the documented provider routes: `book-parcel`, `get-designation`, `find-designation`, `tracking`, `get-shipment-charges`, `get-address-label`, `booking-cancel`, `get-advice`, `mark-advice`, `get-status`, and `get-service-type`.

Set the real HTTPS API host in `functions/.env.<project-id>`. Do not put the provider key in an environment file, source code, or the Vite frontend.

## Notes

- The portal uses Firebase Auth and Cloud Firestore; deploy rules and functions as described above to enable shipper sign-in and callable integrations.
- Dark mode toggle in the topbar flips a `dark` class; wire deeper dark-mode styling into `tailwind.config.js` (`darkMode: "class"`) as you build out more screens.
- Firebase Auth and Firestore are already wired through `src/firebase/firebase.js` and `src/context/AppContext.jsx`.
