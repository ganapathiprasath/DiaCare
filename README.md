# DiaCare — Smart Diabetes Management & Caretaker Monitoring System

DiaCare is a full-stack MERN (MongoDB, Express.js, React, Node.js) healthcare tracking platform for diabetic patients and their family caretakers. Every patient and caretaker record is stored in MongoDB via Mongoose with JWT authentication, role-based access control, consent-based caretaker permissions, server-side scheduled reminders, Web Push notifications, and PDF consultation report export.

## Core Modules

1. **Authentication & Registration**: Landing page, Patient/Caretaker registration with personal & diabetes profile fields, role selection, and Patient Health Profile Setup Wizard.
2. **Patient Dashboard**: Latest, fasting, and post-meal glucose readings, HbA1c, today's medication schedule, key meals, water intake progress, connected caretaker status, quick actions, and live recent activity feed.
3. **Blood Glucose Monitoring**: Add, edit, and delete readings (`fasting`, `before_breakfast`, `after_breakfast`, `before_lunch`, `after_lunch`, `before_dinner`, `after_dinner`, `bedtime`), daily/weekly/monthly charts, fasting vs. post-meal comparison, and clinician-configured target evaluation.
4. **Daily Diet Recommendation System**: Rotating Indian & South Indian meal planner (6 slots) filtering out recorded allergies and dietary restrictions, nutritional estimates, *"Why this food?"* explanations, meal replacement, and meal completion history.
5. **Medicine Management & Reminders**: Track doctor-prescribed medicines, mark doses `Taken` or `Skip` with timestamps, view adherence percentage, and trigger caretaker missed-dose alerts without altering prescriptions.
6. **Caretaker Monitoring System**: Invite code generation, explicit patient approval before access, granular read-only permissions, abnormal-reading and missed-dose alerts, direct `tel:` emergency call actions, and one-click revocation.
7. **Water Intake Tracker**: Configurable daily hydration target (with fluid restriction flag), quick `+250 ml` / `+500 ml` / custom logging, and 7-day history.
8. **Reports & Analytics**: Daily, weekly, and monthly summaries distinguishing missing readings from actual measurements, plus downloadable PDF consultation reports (`/api/reports/export/pdf`).
9. **Doctor & Appointment Management**: Manage clinic contacts, upcoming appointments, automated 24-hour reminders, and visit history.
10. **Profile & Settings**: HbA1c lab history, glucose target settings, notification/Web Push preferences, password management, and permanent account deletion.

## Project Structure

```text
DiaCare/
├── backend/
│   ├── config/db.js
│   ├── middleware/auth.js
│   ├── models/              # 13 Mongoose schemas (User, PatientProfile, GlucoseEntry, ...)
│   ├── routes/              # Express REST API endpoints
│   ├── services/            # dietEngine, notificationService, reminderScheduler, reportService
│   ├── tests/api.test.js    # Integration tests (node --test + supertest + mongodb-memory-server)
│   ├── utils/               # helpers & seedDemo.js
│   ├── app.js
│   ├── server.js
│   └── .env.example
└── frontend/
    ├── public/sw.js         # Web Push Service Worker
    ├── src/
    │   ├── components/
    │   ├── context/
    │   ├── hooks/
    │   ├── layouts/
    │   ├── pages/
    │   └── services/
    └── .env.example
```

## Setup & Installation

### 1. Configure Backend Environment

```bash
cd backend
cp .env.example .env
```

Edit `backend/.env` and provide:
- `MONGODB_URI`: Your MongoDB Atlas connection string (or local MongoDB URI).
- `JWT_SECRET`: A strong random secret key.
- Optional Web Push VAPID keys (generate with `npx web-push generate-vapid-keys`).

Install backend dependencies:

```bash
npm install
```

### 2. Configure Frontend Environment

```bash
cd ../frontend
cp .env.example .env
npm install
```

### 3. Run the Application

In one terminal (backend):
```bash
cd backend
npm run dev
```

In a second terminal (frontend):
```bash
cd frontend
npm run dev
```

Open `http://localhost:5173` in your browser.

### 4. Optional Demonstration Accounts

To seed clearly labelled demonstration accounts (`demo.patient@diacare.app` / `DemoPass123!` and `demo.caretaker@diacare.app` / `DemoPass123!`):

```bash
cd backend
npm run seed:demo
```

### 5. Run Automated Backend Integration Tests

```bash
cd backend
npm test
```

## Medical & Security Disclaimer

DiaCare is a personal health tracking and caretaker communication tool, not a medical device or clinician substitute. All medication schedules and glucose target thresholds must reflect clinician-provided guidance.
