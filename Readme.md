# AI-Powered Daily Time Tracking & Analytics Dashboard

**Short description**  
A single-file web app (HTML/CSS/JS — no frameworks) that lets users log daily activities in minutes, enforces a 24-hour limit (1440 minutes), and displays a date-based analytics dashboard with charts and timeline. Uses Firebase Authentication and Firestore for secure storage.

## Live demo
(Deploy yourself: open index.html locally or host on GitHub Pages / Firebase Hosting; ensure your firebase config is set)

## Video walkthrough
Create a 2–5 minute video showing:
- Sign up / sign in
- Add activities for a date
- Show remaining minutes
- Fill total to 1440 and click Analyse
- Show dashboard / No-data state
- Explain how AI helped (see below)

## Tech stack
- HTML, CSS, JavaScript (DOM API only) — single-file app
- Firebase Authentication (Email/Password + Google)
- Firestore (data at `users/{uid}/days/{YYYY-MM-DD}/activities`)

## How to configure
1. Create Firebase project and enable Auth & Firestore.
2. Copy your `firebaseConfig` into `index.html`.
3. Serve `index.html` (for Google sign-in, ensure the origin is authorized in Firebase Console).

## Features
- Add / edit / delete activities per date
- Remaining minutes shown; prevents >1440 minutes
- `Analyse` enabled when total = 1440
- Pie chart (time per category), bar chart (activity durations), timeline
- Responsive across devices
- Secure: only authenticated users can access data

## How AI was used
- Used an AI assistant to:
  - Draft UI layout and UX flows
  - Generate initial chart-drawing code and data structures
  - Help write README and explanation text

## Future improvements
- Add per-activity start/end times and automatic timeline sorting
- Allow analysing incomplete days (with prediction / suggestions using AI)
- Export / import CSV
- Better UI animations and accessibility improvements
- Offline support & sync
