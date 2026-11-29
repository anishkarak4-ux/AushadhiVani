import type {
  AdherenceSummary,
  CaregiverAlert,
  DoseLogEntry,
  PrescriptionItem,
  TimeSlot,
} from '../types/aushadhi';
import { getSlotClockLabel } from './rxParser';

export function buildDailyDoseEntries(
  items: PrescriptionItem[],
  dayOffset = 0
): DoseLogEntry[] {
  const entries: DoseLogEntry[] = [];
  for (const item of items) {
    for (const slot of item.slots) {
      entries.push({
        id: `dose_${item.id}_${slot}_d${dayOffset}`,
        itemId: item.id,
        drugName: item.drugName,
        strength: item.strength,
        slot,
        scheduledTimeLabel: getSlotClockLabel(slot, item.customTimes),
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

export function createSeedData(): {
  patientName: string;
  patientAge: number;
  caregiverName: string;
  items: PrescriptionItem[];
  doseLogs: DoseLogEntry[];
} {
  const now = new Date().toISOString();
  const items: PrescriptionItem[] = [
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
      remainingPills: 3, // Demonstrates low-stock alert cleanly on initial load
      confidence: 'high',
      source: 'doctor',
      confirmedAt: now,
    },
  ];

  const doseLogs: DoseLogEntry[] = [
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
    // Today's active slots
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
    items,
    doseLogs,
  };
}

export function computeAdherenceSummary(
  items: PrescriptionItem[],
  doseLogs: DoseLogEntry[]
): AdherenceSummary {
  const settled = doseLogs.filter((d) => d.status === 'taken' || d.status === 'missed');
  const takenCount = settled.filter((d) => d.status === 'taken').length;
  const missedCount = settled.filter((d) => d.status === 'missed').length;
  const snoozedCount = doseLogs.filter((d) => d.status === 'snoozed').length;

  const adherencePercent =
    settled.length > 0 ? Math.round((takenCount / settled.length) * 100) : 100;

  const missesBySlot: Record<TimeSlot, number> = { morning: 0, afternoon: 0, night: 0 };
  for (const log of doseLogs) {
    if (log.status === 'missed') {
      missesBySlot[log.slot] += 1;
    }
  }
  let weakestSlot: TimeSlot | null = null;
  let maxMisses = 0;
  for (const slot of ['morning', 'afternoon', 'night'] as TimeSlot[]) {
    if (missesBySlot[slot] > maxMisses) {
      maxMisses = missesBySlot[slot];
      weakestSlot = slot;
    }
  }

  let consecutiveMisses = 0;
  for (let i = doseLogs.length - 1; i >= 0; i--) {
    const status = doseLogs[i].status;
    if (status === 'missed') {
      consecutiveMisses += 1;
    } else if (status === 'taken') {
      break;
    }
  }

  const lowStockItems = items.filter((item) => {
    const dailyNeed = Math.max(1, item.slots.length * item.tabletsPerSlot);
    return Math.floor(item.remainingPills / dailyNeed) <= 3;
  });

  return {
    totalScheduled: settled.length,
    takenCount,
    missedCount,
    snoozedCount,
    adherencePercent,
    weakestSlot,
    lowStockItems,
    consecutiveMisses,
  };
}

export function generateCaregiverAlerts(
  patientName: string,
  summary: AdherenceSummary,
  doseLogs: DoseLogEntry[]
): CaregiverAlert[] {
  const alerts: CaregiverAlert[] = [];

  if (summary.consecutiveMisses >= 2) {
    alerts.push({
      id: 'alert_consec_miss',
      severity: 'critical',
      title: `Repeated Missed Doses (${summary.consecutiveMisses} in a row)`,
      message: `${patientName} missed ${summary.consecutiveMisses} consecutive doses. Consider calling them to check in.`,
      createdAt: 'Triggered now',
      channel: 'WhatsApp',
    });
  } else if (summary.missedCount > 0) {
    const lastMissed = [...doseLogs].reverse().find((l) => l.status === 'missed');
    if (lastMissed) {
      alerts.push({
        id: 'alert_missed_slot',
        severity: 'warning',
        title: `Missed ${lastMissed.slot} medicine (${lastMissed.drugName})`,
        message: `${patientName} has taken ${summary.takenCount} of ${summary.totalScheduled} tracked doses (${summary.adherencePercent}%). Evening reminders may need a quick call.`,
        createdAt: lastMissed.loggedAt ?? 'Recent',
        channel: 'WhatsApp',
      });
    }
  }

  for (const item of summary.lowStockItems) {
    alerts.push({
      id: `alert_stock_${item.id}`,
      severity: 'warning',
      title: `Low Stock: ${item.drugName} ${item.strength}`,
      message: `Only ${item.remainingPills} tablet(s) left (<=3 days supply). Order a refill soon.`,
      createdAt: 'Stock check',
      channel: 'SMS',
    });
  }

  return alerts;
}
