# AushadhiVani — 3-Minute YouTube Demo Script (Common Login + 3 Role Tabs)

Record your screen at 1080p in Chrome/Edge at `http://localhost:3000/`. Open **3 tabs on `http://localhost:3000/`**:
- Tab 1: Sign in as **Doctor** → lands at `/doctor`
- Tab 2: Sign in as **Patient** → lands at `/patient`
- Tab 3: Sign in as **Caregiver** → lands at `/caregiver`

*(Each tab stores its own `sessionStorage` session, so all 3 users stay logged in simultaneously on the same host!)*

## 0:00 – 0:30 | Common Login Page & Role-Locked Workspaces
- **Screen:** Show the common login page on `http://localhost:3000/`, click **Sign In as Doctor** in Tab 1 (`/doctor`), **Sign In as Patient** in Tab 2 (`/patient`), and **Sign In as Caregiver** in Tab 3 (`/caregiver`).
- **Say:**
  "Hi, we're Team Waffle, and this is **AushadhiVani** — a voice-first prescription, dose-logging, and caregiver adherence system for Bharat. From one common login page with zero external API keys or Firebase needed, each user lands in their own role-locked workspace and stays synced in real time."

## 0:30 – 1:15 | Doctor Workspace (`/doctor`): 15s Voice Rx + Safety Check
- **Action 1:** Point to **Zero-Key Mode** badge.
- **Action 2:** Click **Safety Check Demo** to show `Amlodipine 500` highlighted in **amber** (blocked until verified), then **Thyroid + Acidity (With Self-Correction)** to show `"raat ko... nahi subah khaali pet"` resolving automatically.
- **Action 3:** Click **Diabetes + BP (Hinglish OPD)** (or speak live via mic/Wispr Flow) and click **Confirm & Send to Patient**.

## 1:15 – 2:10 | Patient Workspace (`/patient`): Mother-Tongue Audio & "Kha Li" Voice Log
- **Action 1:** Switch to Tab 2 (`/patient`) — show the newly confirmed prescription synced live automatically!
- **Action 2:** Select **हिन्दी** (or **বাংলা**) and click **Play Prescription** so viewers hear the spoken explanation aloud.
- **Action 3:** Click **Simulate Dose Time**, hear the spoken prompt, and speak/click **"Kha li"** — watch the dose mark **TAKEN** and pill count drop from `60` to `59`.
- **Action 4:** Click **`"Ye goli khaali pet leni hai kya?"`** (grounded answer) and **`"Can I stop BP medicine if I feel fine?"`** (safe refusal directing to doctor).

## 2:10 – 2:45 | Caregiver Workspace (`/caregiver`) & Doctor Follow-Up Loop
- **Action 1:** Switch to Tab 3 (`/caregiver`) — point out the live updated voice log (`Logged via voice ("Kha li")`) and click **Simulate 2 Missed Night Doses** to fire the critical **WhatsApp Repeated Missed Doses** alert.
- **Action 2:** Briefly show Tab 1 (`/doctor`) **Follow-Up Adherence Card** updating live with the patient's home adherence summary.
- **Say:**
  "From a 15-second OPD dictation to mother-tongue guidance, spoken dose logs, and family peace of mind — that's AushadhiVani. Thank you!"
