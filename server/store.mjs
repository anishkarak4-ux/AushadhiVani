import fs from 'node:fs';
import path from 'node:path';
import { createSeedUsers } from './auth.mjs';

const SLOT_CLOCK_LABELS = {
  morning: '9:00 AM',
  afternoon: '2:00 PM',
  night: '9:00 PM',
};

export function createSeedClinicalData() {
  const now = new Date().toISOString();
  const items = [
    {
      id: 'rx_seed_metformin',
      drugName: 'Metformin',
      strength: '500 mg',
      purpose: {
        hi: 'खून में शुगर को कंट्रोल रखने के लिए',
        bn: 'রক্তের সুগার নিয়ন্ত্রণে রাখার জন্য',
        en: 'Helps keep your blood sugar under control',
      },
      precautions: {
        hi: 'हमेशा खाने के बाद लें ताकि पेट खराब न हो। अचानक चक्कर आए तो मीठा खाएं।',
        bn: 'পেটের অস্বস্তি এড়াতে সবসময় খাবারের পর খান। মাথা ঘুরলে সামান্য মিষ্টি খান।',
        en: 'Always take after meals to avoid stomach upset. Keep a sweet handy if dizzy.',
      },
      slots: ['morning', 'night'],
      dosePerSlot: '1 tablet',
      tabletsPerSlot: 1,
      foodRule: 'after_food',
      durationDays: 30,
      remainingPills: 54,
      confidence: 'high',
      source: 'doctor',
      confirmedAt: now,
    },
    {
      id: 'rx_seed_amlodipine',
      drugName: 'Amlodipine',
      strength: '5 mg',
      purpose: {
        hi: 'ब्लड प्रेशर (BP) को नॉर्मल रखने के लिए',
        bn: 'রক্তচাপ (BP) স্বাভাবিক রাখার জন্য',
        en: 'Keeps your blood pressure steady and protects the heart',
      },
      precautions: {
        hi: 'बिना डॉक्टर से पूछे बंद न करें। उठते समय धीरे उठें।',
        bn: 'ডাক্তারের পরামর্শ ছাড়া হঠাৎ বন্ধ করবেন না। শোওয়া থেকে ধীরে উঠুন।',
        en: 'Do not stop suddenly without consulting your doctor. Stand up slowly.',
      },
      slots: ['night'],
      dosePerSlot: '1 tablet',
      tabletsPerSlot: 1,
      foodRule: 'after_food',
      durationDays: 30,
      remainingPills: 3,
      confidence: 'high',
      source: 'doctor',
      confirmedAt: now,
    },
  ];

  const doseLogs = [
    {
      id: 'seed_d-2_m1',
      itemId: 'rx_seed_metformin',
      drugName: 'Metformin',
      strength: '500 mg',
      slot: 'morning',
      scheduledTimeLabel: '9:00 AM',
      foodRule: 'after_food',
      dosePerSlot: '1 tablet',
      tabletsPerSlot: 1,
      status: 'taken',
      snoozeCount: 0,
      loggedAt: '2 days ago · 9:12 AM',
      loggedVia: 'voice',
      spokenUtterance: 'Kha li',
      dayOffset: -2,
    },
    {
      id: 'seed_d-2_m2',
      itemId: 'rx_seed_metformin',
      drugName: 'Metformin',
      strength: '500 mg',
      slot: 'night',
      scheduledTimeLabel: '9:00 PM',
      foodRule: 'after_food',
      dosePerSlot: '1 tablet',
      tabletsPerSlot: 1,
      status: 'taken',
      snoozeCount: 0,
      loggedAt: '2 days ago · 9:18 PM',
      loggedVia: 'voice',
      spokenUtterance: 'Haan le li',
      dayOffset: -2,
    },
    {
      id: 'seed_d-2_a1',
      itemId: 'rx_seed_amlodipine',
      drugName: 'Amlodipine',
      strength: '5 mg',
      slot: 'night',
      scheduledTimeLabel: '9:00 PM',
      foodRule: 'after_food',
      dosePerSlot: '1 tablet',
      tabletsPerSlot: 1,
      status: 'missed',
      snoozeCount: 2,
      loggedAt: '2 days ago · Missed',
      loggedVia: 'auto_timeout',
      dayOffset: -2,
    },
    {
      id: 'seed_d-1_m1',
      itemId: 'rx_seed_metformin',
      drugName: 'Metformin',
      strength: '500 mg',
      slot: 'morning',
      scheduledTimeLabel: '9:00 AM',
      foodRule: 'after_food',
      dosePerSlot: '1 tablet',
      tabletsPerSlot: 1,
      status: 'taken',
      snoozeCount: 0,
      loggedAt: 'Yesterday · 9:05 AM',
      loggedVia: 'voice',
      spokenUtterance: 'Kha li',
      dayOffset: -1,
    },
    {
      id: 'seed_d-1_m2',
      itemId: 'rx_seed_metformin',
      drugName: 'Metformin',
      strength: '500 mg',
      slot: 'night',
      scheduledTimeLabel: '9:00 PM',
      foodRule: 'after_food',
      dosePerSlot: '1 tablet',
      tabletsPerSlot: 1,
      status: 'taken',
      snoozeCount: 0,
      loggedAt: 'Yesterday · 9:10 PM',
      loggedVia: 'voice',
      spokenUtterance: 'Ho gaya',
      dayOffset: -1,
    },
    {
      id: 'seed_d-1_a1',
      itemId: 'rx_seed_amlodipine',
      drugName: 'Amlodipine',
      strength: '5 mg',
      slot: 'night',
      scheduledTimeLabel: '9:00 PM',
      foodRule: 'after_food',
      dosePerSlot: '1 tablet',
      tabletsPerSlot: 1,
      status: 'taken',
      snoozeCount: 0,
      loggedAt: 'Yesterday · 9:11 PM',
      loggedVia: 'voice',
      spokenUtterance: 'Kha li',
      dayOffset: -1,
    },
    {
      id: 'seed_d0_m1',
      itemId: 'rx_seed_metformin',
      drugName: 'Metformin',
      strength: '500 mg',
      slot: 'morning',
      scheduledTimeLabel: '9:00 AM',
      foodRule: 'after_food',
      dosePerSlot: '1 tablet',
      tabletsPerSlot: 1,
      status: 'taken',
      snoozeCount: 0,
      loggedAt: 'Today · 9:08 AM',
      loggedVia: 'voice',
      spokenUtterance: 'Kha li',
      dayOffset: 0,
    },
    {
      id: 'seed_d0_m2',
      itemId: 'rx_seed_metformin',
      drugName: 'Metformin',
      strength: '500 mg',
      slot: 'night',
      scheduledTimeLabel: '9:00 PM',
      foodRule: 'after_food',
      dosePerSlot: '1 tablet',
      tabletsPerSlot: 1,
      status: 'due',
      snoozeCount: 0,
      dayOffset: 0,
    },
    {
      id: 'seed_d0_a1',
      itemId: 'rx_seed_amlodipine',
      drugName: 'Amlodipine',
      strength: '5 mg',
      slot: 'night',
      scheduledTimeLabel: '9:00 PM',
      foodRule: 'after_food',
      dosePerSlot: '1 tablet',
      tabletsPerSlot: 1,
      status: 'due',
      snoozeCount: 0,
      dayOffset: 0,
    },
  ];

  return {
    patientName: 'Ramesh Sharma',
    patientAge: 68,
    caregiverName: 'Ananya Sharma (Bengaluru)',
    patientLanguage: 'hi',
    items,
    doseLogs,
    lastActivityNotice: 'System initialized with baseline chronic care record.',
  };
}

export function buildDailyDoseEntries(items, dayOffset = 0) {
  const entries = [];
  for (const item of items) {
    for (const slot of item.slots) {
      entries.push({
        id: `dose_${item.id}_${slot}_d${dayOffset}`,
        itemId: item.id,
        drugName: item.drugName,
        strength: item.strength,
        slot,
        scheduledTimeLabel: item.customTimes?.[slot] ?? SLOT_CLOCK_LABELS[slot],
        foodRule: item.foodRule,
        dosePerSlot: item.dosePerSlot,
        tabletsPerSlot: item.tabletsPerSlot,
        status: 'upcoming',
        snoozeCount: 0,
        dayOffset,
      });
    }
  }
  return entries;
}

export class ServerStore {
  constructor(dbPath = null) {
    this.dbPath = dbPath;
    this.state = this.loadOrSeed();
  }

  loadOrSeed() {
    if (this.dbPath && fs.existsSync(this.dbPath)) {
      try {
        const raw = fs.readFileSync(this.dbPath, 'utf-8');
        const parsed = JSON.parse(raw);
        if (parsed && parsed.clinical && Array.isArray(parsed.users)) {
          return {
            users: parsed.users,
            sessions: parsed.sessions ?? {},
            clinical: parsed.clinical,
          };
        }
      } catch {
        // fallback to fresh seed
      }
    }

    return {
      users: createSeedUsers(),
      sessions: {},
      clinical: createSeedClinicalData(),
    };
  }

  save() {
    if (!this.dbPath) return;
    const dir = path.dirname(this.dbPath);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(this.dbPath, JSON.stringify(this.state, null, 2), 'utf-8');
  }

  getPublicClinicalState() {
    return this.state.clinical;
  }

  setLanguage(language) {
    if (!['hi', 'bn', 'en'].includes(language)) return this.state.clinical;
    this.state.clinical.patientLanguage = language;
    this.save();
    return this.state.clinical;
  }

  confirmPrescription(doctorName, newItems) {
    const historyLogs = this.state.clinical.doseLogs.filter((d) => d.dayOffset < 0);
    const todayLogs = buildDailyDoseEntries(newItems, 0).map((entry, idx) =>
      idx === 0 ? { ...entry, status: 'due' } : entry
    );
    this.state.clinical.items = newItems;
    this.state.clinical.doseLogs = [...historyLogs, ...todayLogs];
    this.state.clinical.lastActivityNotice = `${doctorName} confirmed & sent ${newItems.length} medicine(s) to ${this.state.clinical.patientName}.`;
    this.save();
    return this.state.clinical;
  }

  addPatientMedicine(patientName, item) {
    this.state.clinical.items = [...this.state.clinical.items, item];
    const newLogs = buildDailyDoseEntries([item], 0);
    this.state.clinical.doseLogs = [...this.state.clinical.doseLogs, ...newLogs];
    this.state.clinical.lastActivityNotice = `${patientName} added ${item.drugName} via voice read-back.`;
    this.save();
    return this.state.clinical;
  }

  logDose({ doseId, action, via, utterance }) {
    const nowLabel = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
    let targetItemId = null;
    let pillsConsumed = 0;

    this.state.clinical.doseLogs = this.state.clinical.doseLogs.map((log) => {
      if (log.id !== doseId) return log;

      if (action === 'taken') {
        targetItemId = log.itemId;
        pillsConsumed = log.tabletsPerSlot;
        return {
          ...log,
          status: 'taken',
          loggedAt: `Today · ${nowLabel}`,
          loggedVia: via,
          spokenUtterance: utterance,
        };
      }

      if (action === 'snoozed') {
        const nextSnoozeCount = (log.snoozeCount ?? 0) + 1;
        const escalatedToMissed = nextSnoozeCount >= 2;
        return {
          ...log,
          snoozeCount: nextSnoozeCount,
          status: escalatedToMissed ? 'missed' : 'snoozed',
          loggedAt: escalatedToMissed ? `Today · ${nowLabel} (Missed)` : 'Snoozed 15m',
          loggedVia: via,
          spokenUtterance: utterance,
        };
      }

      return {
        ...log,
        status: 'missed',
        loggedAt: `Today · ${nowLabel} (Missed)`,
        loggedVia: via,
        spokenUtterance: utterance,
      };
    });

    if (targetItemId && pillsConsumed > 0) {
      this.state.clinical.items = this.state.clinical.items.map((item) => {
        if (item.id !== targetItemId) return item;
        return {
          ...item,
          remainingPills: Math.max(0, item.remainingPills - pillsConsumed),
        };
      });
    }

    this.state.clinical.lastActivityNotice = `${this.state.clinical.patientName} logged dose as ${action}${
      utterance ? ` ("${utterance}")` : ''
    }.`;
    this.save();
    return this.state.clinical;
  }

  triggerNextDueReminder() {
    const logs = this.state.clinical.doseLogs;
    const existingDue = logs.find(
      (d) => d.dayOffset === 0 && (d.status === 'due' || d.status === 'snoozed')
    );
    if (existingDue) {
      this.state.clinical.doseLogs = logs.map((d) =>
        d.id === existingDue.id ? { ...d, status: 'due' } : d
      );
      this.save();
      return { clinical: this.state.clinical, dueDose: { ...existingDue, status: 'due' } };
    }

    const nextUpcoming = logs.find((d) => d.dayOffset === 0 && d.status === 'upcoming');
    if (nextUpcoming) {
      this.state.clinical.doseLogs = logs.map((d) =>
        d.id === nextUpcoming.id ? { ...d, status: 'due' } : d
      );
      this.save();
      return { clinical: this.state.clinical, dueDose: { ...nextUpcoming, status: 'due' } };
    }

    const firstToday = logs.find((d) => d.dayOffset === 0);
    if (firstToday) {
      this.state.clinical.doseLogs = logs.map((d) =>
        d.id === firstToday.id ? { ...d, status: 'due', snoozeCount: 0 } : d
      );
      this.save();
      return {
        clinical: this.state.clinical,
        dueDose: { ...firstToday, status: 'due', snoozeCount: 0 },
      };
    }

    return { clinical: this.state.clinical, dueDose: null };
  }

  simulateConsecutiveMisses() {
    let injected = 0;
    this.state.clinical.doseLogs = this.state.clinical.doseLogs.map((log) => {
      if (log.dayOffset === 0 && log.status !== 'missed' && injected < 2) {
        injected += 1;
        return {
          ...log,
          status: 'missed',
          snoozeCount: 2,
          loggedAt: 'Today · Missed reminder',
          loggedVia: 'auto_timeout',
        };
      }
      return log;
    });
    this.state.clinical.lastActivityNotice =
      'Simulated 2 consecutive missed night doses — Caregiver alert fired.';
    this.save();
    return this.state.clinical;
  }

  resetClinicalData() {
    const lang = this.state.clinical.patientLanguage ?? 'hi';
    this.state.clinical = {
      ...createSeedClinicalData(),
      patientLanguage: lang,
      lastActivityNotice: 'Demo baseline restored across all connected hosts.',
    };
    this.save();
    return this.state.clinical;
  }
}
