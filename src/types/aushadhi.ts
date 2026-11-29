export type LanguageCode = 'hi' | 'bn' | 'en';

export type UserRole = 'doctor' | 'patient' | 'caregiver';

export interface AuthUser {
  id: string;
  username: string;
  email: string;
  role: UserRole;
  name: string;
  subtitle: string;
}

export interface HostInfo {
  activePort: number;
  serverConnected: boolean;
  mode: string;
}

export type TimeSlot = 'morning' | 'afternoon' | 'night';

export type FoodRule = 'before_food' | 'after_food' | 'empty_stomach' | 'with_water';

export type ConfidenceLevel = 'high' | 'medium' | 'low';

export type DoseStatus = 'upcoming' | 'due' | 'snoozed' | 'taken' | 'missed';

export interface LocalizedText {
  hi: string;
  bn: string;
  en: string;
}

export interface PrescriptionItem {
  id: string;
  drugName: string;
  strength: string;
  purpose: LocalizedText;
  precautions: LocalizedText;
  slots: TimeSlot[];
  customTimes?: Partial<Record<TimeSlot, string>>;
  dosePerSlot: string;
  tabletsPerSlot: number;
  foodRule: FoodRule;
  durationDays: number;
  remainingPills: number;
  confidence: ConfidenceLevel;
  confidenceReason?: string;
  source: 'doctor' | 'patient_self_added';
  confirmedAt: string;
}

export interface DoseLogEntry {
  id: string;
  itemId: string;
  drugName: string;
  strength: string;
  slot: TimeSlot;
  scheduledTimeLabel: string;
  foodRule: FoodRule;
  dosePerSlot: string;
  tabletsPerSlot: number;
  status: DoseStatus;
  snoozeCount: number;
  loggedAt?: string;
  loggedVia?: 'voice' | 'button' | 'auto_timeout';
  spokenUtterance?: string;
  dayOffset: number; // 0 = today, -1 = yesterday, etc.
}

export interface CaregiverAlert {
  id: string;
  severity: 'warning' | 'critical';
  title: string;
  message: string;
  createdAt: string;
  channel: 'WhatsApp' | 'SMS';
}

export interface AdherenceSummary {
  totalScheduled: number;
  takenCount: number;
  missedCount: number;
  snoozedCount: number;
  adherencePercent: number;
  weakestSlot: TimeSlot | null;
  lowStockItems: PrescriptionItem[];
  consecutiveMisses: number;
}

export interface ParseResult {
  rawTranscript: string;
  cleanedTranscript: string;
  items: PrescriptionItem[];
  hasLowConfidence: boolean;
  parseMode: 'local_zero_key' | 'gemini_optional';
}

export interface GroundedAnswer {
  answered: boolean;
  spokenText: string;
  displayText: string;
  matchedDrugs: string[];
}
