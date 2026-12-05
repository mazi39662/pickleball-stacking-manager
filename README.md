# CourtStack — Pickleball Stacking Manager

A modern, responsive, mobile-first Pickleball Stacking Manager built with **Vue 3, Vite, TypeScript, Tailwind CSS, Pinia, Vue Router, Firebase (Authentication + Cloud Firestore), and Vercel**.

Designed for pickleball organizers to manage open-play sessions, paddle stacking queues, multi-court assignments, match results, and player win/loss statistics in just a few taps.

---

## Tech Stack

- **Frontend:** Vue 3 (`<script setup>` Composition API), Vite, TypeScript, Tailwind CSS, Lucide Vue Next
- **State & Routing:** Pinia, Vue Router (with auth route guards)
- **Backend:** Firebase Authentication (Email/Password), Cloud Firestore (transactions & batched writes), Firebase Security Rules
- **Hosting:** Vercel (`vercel.json` SPA rewrites)
- **Testing:** Vitest (unit tests for the standalone matchmaking engine)

---

## Core Features

1. **Registered User & Guest Mode**
   - Email/password registration and login via Firebase Auth.
   - Instant **Guest Mode** using temporary browser storage (`localStorage` / `sessionStorage`) without creating Firestore records.
   - One-click **Transfer Guest Data to Account** when a guest signs up or logs in.
2. **Standalone Matchmaking Engine (`src/engines/matchmakingEngine.ts`)**
   - Independent TypeScript module (zero Vue/Pinia/Firebase coupling) with Vitest coverage.
   - Configurable rules: **WIN-WIN** (winners stay paired in Winners Stack by default), **LOSE-LOSE** (losers rotate to Losers Stack), and **Mixed Individual Results**.
   - Multi-court auto-fill, zero double-booking, never forces matches with fewer than 4 available players.
3. **Tournament-Style Matchmaking Board**
   - Live court match cards (`Team A vs Team B`) with drag-and-drop AND touch-friendly manual swap/move/partner-rotation controls.
   - Distinct color-coded stacks: **Winners (Green)**, **Losers (Red)**, **Waiting (Amber)**, **Playing (Blue)**.
   - Confirm Result, **Undo Last Result**, and **Edit Result** with Firestore transactions and duplicate-submission protection.
4. **Organizer Permissions**
   - Enforced in both the UI/Pinia stores and `firebase/firestore.rules`.
5. **Player Statistics & Session History**
   - Win percentage `(Total Wins / Total Games) × 100`, player profile modal with recent match history, sortable leaderboards (Most Wins, Win %, Most Games), and past session archives.

---

## Getting Started

### 1. Install dependencies

```bash
npm install
```

### 2. Configure Firebase (optional for local development)

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

Fill in your Firebase web app credentials:

```env
VITE_FIREBASE_API_KEY=your_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_project.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
VITE_FIREBASE_APP_ID=your_app_id
```

> **Local Development Mode:** If `.env` Firebase values are left blank, the app automatically runs in a clearly labeled **Local Development Mode** using browser storage so you can develop and test every feature (including guest-to-registered migration) immediately without Firebase credentials.

### 3. Run the development server

```bash
npm run dev
```

### 4. Run tests & production build

```bash
npm run test
npm run build
```

---

## Firebase Setup & Security Rules

1. In the [Firebase Console](https://console.firebase.google.com/), enable **Authentication → Email/Password** and **Cloud Firestore**.
2. Deploy the Firestore security rules and composite indexes from the `firebase/` folder:
   - `firebase/firestore.rules`
   - `firebase/firestore.indexes.json`
3. Example CLI deployment (after `firebase login` and `firebase init firestore`):

```bash
firebase deploy --only firestore:rules,firestore:indexes
```

### Firestore Collections

- `users/{userId}` — Registered organizer profile
- `players/{playerId}` — Saved player roster with lifetime wins/losses/games
- `sessions/{sessionId}` — Stacking session metadata, courts, status, and rules
- `sessions/{sessionId}/players/{playerId}` — Session participants, stacks, queue positions, and session stats
- `sessions/{sessionId}/matches/{matchId}` — Active, completed, and cancelled matches
- `sessions/{sessionId}/matchResults/{resultId}` — Individual per-player match outcomes

---

## Deploying to Vercel

1. Push this repository to GitHub/GitLab/Bitbucket and import it in [Vercel](https://vercel.com).
2. Framework preset: **Vite** (Build command: `npm run build`, Output directory: `dist`).
3. Add all six `VITE_FIREBASE_*` environment variables in Vercel Project Settings → Environment Variables.
4. `vercel.json` is pre-configured to rewrite all SPA routes to `/index.html`.
