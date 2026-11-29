# AushadhiVani

**Voice-first prescriptions, spoken dose logging, and family caregiver adherence loop for India.**

Built for **Scaler × Wispr Flow: Build for Bharat (Round 2 — Healthcare Access)** by **Team Waffle**.

---

## One-Command Startup (Zero Secret Keys & No Firebase Needed)

AushadhiVani runs on **one unified server (`http://localhost:3000`)** with a **common login page** (`/`). Doctor, Patient, and Caregiver all sign in from the same portal and are routed strictly to their role-specific workspace (`/doctor`, `/patient`, `/caregiver`).

Authentication uses built-in salted `scrypt` password verification, per-tab bearer tokens (`sessionStorage`), and live Server-Sent Events (`SSE`) synchronization—so you can run all 3 users simultaneously across 3 browser tabs or 3 devices with **zero Firebase or external API keys**.

### Option 1: Docker Compose (Recommended)
```bash
docker compose up --build
```
Then open **[http://localhost:3000](http://localhost:3000)** in Chrome/Edge.

### Option 2: Local Node.js
```bash
npm install
npm run build
npm start
```
Then open **[http://localhost:3000](http://localhost:3000)**.

> **Demo Accounts (1-click sign-in buttons also provided on the Login Page):**
> - **Doctor (`/doctor`):** `doctor@aushadhivani.in` / `doctor123`
> - **Patient (`/patient`):** `patient@aushadhivani.in` / `patient123`
> - **Caregiver (`/caregiver`):** `caregiver@aushadhivani.in` / `caregiver123`

> **Optional AI Key:** You can optionally supply a Google Gemini API key via `.env` (`VITE_OPTIONAL_GEMINI_KEY=...`) or inside the in-app **Zero-Key Mode / Settings** modal. If unset, the app clearly displays *"Optional AI key not set"* and runs on our built-in zero-key Indian clinical voice parser, glossary, and grounded Q&A engine.

---

## Role-Locked End-to-End Flow

1. **Doctor (`/doctor`) — 15s OPD Voice Rx:**
   - Doctor speaks code-mixed Indian instructions (e.g., `"Metformin 500, subah-shaam khane ke baad, 30 din. Amlodipine 5, raat ko ek, 30 din."`).
   - Built-in parser handles **mid-sentence self-corrections** (`"raat ko... nahi subah khaali pet"`), maps Indian timing/food idioms, and flags unusual dosages or unknown drugs in **amber** until verified.
   - Doctor clicks **Confirm & Send to Patient**, live-pushing the schedule over SSE to the Patient workspace.
2. **Patient (`/patient`) — Mother-Tongue Audio & Voice Logging:**
   - Accessible, zero-typing UI supporting **Hindi (`हिन्दी`)**, **Bengali (`বাংলা`)**, and **English (`en-IN`)**.
   - **Play Prescription** reads each medicine's purpose, timing, food rule, and precautions aloud in the patient's language.
   - **Simulate Dose Time** triggers a spoken dose reminder and listens for `"Kha li"`, `"Haan le li"`, `"Kheye niyechi"`, or `"Baad mein"` (plus tactile fallback buttons).
   - **Grounded Q&A** answers strictly from the confirmed prescription record and safely refuses out-of-scope dose changes.
3. **Caregiver (`/caregiver`) & Doctor Adherence Loop:**
   - Repeated missed doses or low stock (`<=3 days`) trigger automated WhatsApp/SMS caregiver alerts in real time.
   - Doctors see a **Follow-Up Adherence Card** summarizing percentage adherence and weakest time slot.

---

## Architecture & Project Structure

- `server/index.mjs`, `server/auth.mjs`, `server/store.mjs` — Unified Node HTTP server (`:3000`), salted `scrypt` authentication, RBAC API enforcement, JSON persistence, and SSE live broadcast
- `src/components/LoginPage.tsx` — Common 3-user login & account creation portal with 1-click demo accounts
- `src/engine/rxParser.ts` — Code-mixed Hinglish/Indian Rx parser, self-correction resolver, safety flagger, and optional Gemini fallback
- `src/engine/voiceIntent.ts` — Multilingual dose reply classifier, prescription TTS readout generator, and prescription-grounded Q&A
- `src/engine/adherenceEngine.ts` — Dose scheduler, adherence calculator, and caregiver alert trigger engine
- `src/services/speechService.ts` — Browser `SpeechRecognition` (`hi-IN`, `bn-IN`, `en-IN`) & `speechSynthesis` service
- `src/components/` — Role-locked `DoctorView`, `PatientView`, `CaregiverView`, `SettingsModal`

## Tests & Verification
```bash
npm test
npm run build
```
