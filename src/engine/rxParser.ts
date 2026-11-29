import { FOOD_RULE_LABELS, SLOT_LABELS } from '../data/i18nCopy';
import { INDIAN_DRUG_KNOWLEDGE, type DrugKnowledgeEntry } from '../data/indianGlossary';
import type {
  ConfidenceLevel,
  FoodRule,
  LanguageCode,
  ParseResult,
  PrescriptionItem,
  TimeSlot,
} from '../types/aushadhi';

const REPAIR_MARKER_REGEX =
  /(?:\.{2,}|,|—|-|\s)+(?:nahi|nahin|sorry|actually|matlab|wait)\s+(?=(?:subah|raat|dopahar|shaam|khaali|khali|khane|before|after|morning|afternoon|night|evening|ek|do|teen|\d+))/i;

const SLOT_CLOCK_LABELS: Record<TimeSlot, string> = {
  morning: '9:00 AM',
  afternoon: '2:00 PM',
  night: '9:00 PM',
};

function makeId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * Resolves mid-sentence self-corrections inside a single medicine clause.
 * Example: "Thyronorm 50, raat ko... nahi subah khaali pet" -> preserves "Thyronorm 50" + "subah khaali pet".
 */
export function resolveClauseSelfCorrection(clause: string): {
  resolved: string;
  repaired: boolean;
} {
  const match = REPAIR_MARKER_REGEX.exec(clause);
  if (!match || match.index === undefined) {
    return { resolved: clause.trim(), repaired: false };
  }

  const beforeRepair = clause.slice(0, match.index).trim();
  const afterRepair = clause.slice(match.index + match[0].length).trim();
  const drugPrefix = extractLeadingDrugPhrase(beforeRepair);

  const combined = drugPrefix
    ? `${drugPrefix}, ${afterRepair}`
    : afterRepair;

  return { resolved: combined.trim(), repaired: true };
}

function extractLeadingDrugPhrase(text: string): string {
  const commaParts = text.split(',');
  if (commaParts.length > 1) {
    return commaParts[0].trim();
  }
  const tokens = text.split(/\s+/);
  const kept: string[] = [];
  for (const token of tokens.slice(0, 3)) {
    if (
      /^(subah|raat|dopahar|shaam|khaali|khane|morning|night|afternoon)$/i.test(token)
    ) {
      break;
    }
    kept.push(token);
  }
  return kept.join(' ').trim();
}

function normalizeIndicDigits(text: string): string {
  const bengaliDigits = '০১২৩৪৫৬৭৮৯';
  const devanagariDigits = '०१२३४৫৬७८९'.replace('৫', '५');
  return text
    .replace(/[০-৯]/g, (d) => String(bengaliDigits.indexOf(d)))
    .replace(/[०-९]/g, (d) => String(devanagariDigits.indexOf(d)));
}

function findDrugInKnowledge(clauseLower: string): {
  entry: DrugKnowledgeEntry | null;
  matchedAlias: string | null;
} {
  for (const entry of INDIAN_DRUG_KNOWLEDGE) {
    for (const alias of entry.aliases) {
      const isAscii = /^[\x00-\x7F]+$/.test(alias);
      if (isAscii) {
        const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const regex = new RegExp(`\\b${escaped}\\b`, 'i');
        if (regex.test(clauseLower)) {
          return { entry, matchedAlias: alias };
        }
      } else if (clauseLower.includes(alias)) {
        return { entry, matchedAlias: alias };
      }
    }
  }
  return { entry: null, matchedAlias: null };
}

const DRUG_SPLIT_TERMS = Array.from(
  new Set(
    INDIAN_DRUG_KNOWLEDGE.flatMap((entry) => entry.aliases)
      .map((alias) => alias.split(/\s+/)[0].toLowerCase())
      .filter(
        (word) =>
          ![
            'sugar',
            'diabetes',
            'bp',
            'blood',
            'gas',
            'acidity',
            'fever',
            'bukhar',
            'cholesterol',
            'thyroid',
          ].includes(word)
      )
  )
).map((term) => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));

const AUR_DRUG_SPLIT_REGEX = new RegExp(
  `\\s+\\baur\\b\\s+(?=(?:${DRUG_SPLIT_TERMS.join('|')})\\b)`,
  'i'
);

function splitIntoMedicineClauses(transcript: string): string[] {
  const normalized = transcript
    .replace(/[।|;]+/g, '.')
    .replace(/\s+(?:and then|phir)\s+/gi, '. ')
    .trim();

  // Split on single sentence-ending periods (avoiding decimal points like 2.5 and ellipses "...")
  const rawSegments = normalized
    .split(/(?<!\.)\.(?!\.|\d)/)
    .map((s) => s.trim())
    .filter(Boolean);

  const clauses: string[] = [];
  for (const seg of rawSegments) {
    // Only split on "aur" when followed by an actual drug/brand name (not "dopahar aur raat")
    const aurParts = seg.split(AUR_DRUG_SPLIT_REGEX);
    for (const part of aurParts) {
      const trimmed = part.trim();
      if (trimmed.length > 1) {
        clauses.push(trimmed);
      }
    }
  }
  return clauses;
}

function extractStrength(
  clause: string,
  knowledge: DrugKnowledgeEntry | null
): {
  strength: string;
  numericValue: number | null;
  explicitlyDetected: boolean;
} {
  const unitMatch = clause.match(/(\d+(?:\.\d+)?)\s*(mg|mcg|g|ml)\b/i);
  if (unitMatch) {
    const num = Number.parseFloat(unitMatch[1]);
    return {
      strength: `${unitMatch[1]} ${unitMatch[2].toLowerCase()}`,
      numericValue: num,
      explicitlyDetected: true,
    };
  }

  const standaloneNumMatch = clause.match(
    /(?:metformin|amlo\w*|glime\w*|telm\w*|atorva\w*|thyro\w*|pan\w*|dolo|paracetamol|ecosprin|crocin|মেটফ\S*|অ্যামলো\S*|এমলো\S*|থাইর\S*|প্যান\S*|ডোলো|প্যারাসি\S*|मेटफ\S*|एमलो\S*|थायर\S*|पैंटो\S*|डोलो)\s+(\d+(?:\.\d+)?)\b/i
  );
  if (standaloneNumMatch) {
    const num = Number.parseFloat(standaloneNumMatch[1]);
    const unit = knowledge?.defaultStrength.includes('mcg') ? 'mcg' : 'mg';
    return {
      strength: `${standaloneNumMatch[1]} ${unit}`,
      numericValue: num,
      explicitlyDetected: true,
    };
  }

  if (knowledge) {
    const fallbackNum = Number.parseFloat(knowledge.defaultStrength);
    return {
      strength: knowledge.defaultStrength,
      numericValue: Number.isNaN(fallbackNum) ? null : fallbackNum,
      explicitlyDetected: false,
    };
  }

  return { strength: 'dose unclear', numericValue: null, explicitlyDetected: false };
}

function extractSlotsAndCustomTimes(clauseLower: string): {
  slots: TimeSlot[];
  customTimes: Partial<Record<TimeSlot, string>>;
  explicitSlots: boolean;
} {
  const slots = new Set<TimeSlot>();
  const customTimes: Partial<Record<TimeSlot, string>> = {};

  if (
    /\b(subah[- ]*shaam|sokal[- ]*(?:raat|sondha)|morning[- ]*(?:and|&)?[- ]*night|do baar|du\s*bar|twice|bd)\b/i.test(
      clauseLower
    ) ||
    /(सुबह[- ]*शाम|दिन\s*में\s*दो\s*बार|সকাল[- ]*(?:রাত|সন্ধ্যা)|দিনে\s*(?:দুই|২)\s*বার)/.test(
      clauseLower
    )
  ) {
    slots.add('morning');
    slots.add('night');
  }

  if (
    /\b(teen baar|3 baar|tin\s*bar|thrice|tds|subah[- ,]*dopahar[- ,]*(?:aur )?raat|sokal[- ,]*dupur[- ,]*(?:ar |o )?raat)\b/i.test(
      clauseLower
    ) ||
    /(तीन\s*बार|3\s*बार|দিনে\s*(?:তিন|৩)\s*বার|সকাল[- ,]*দুপুর[- ,]*রাত)/.test(clauseLower)
  ) {
    slots.add('morning');
    slots.add('afternoon');
    slots.add('night');
  }

  if (
    /\b(subah|sokal|morning|savere|od|nashta|nashte)\b/i.test(clauseLower) ||
    /(सुबह|सवेरे|सकाल|সকাল)/.test(clauseLower)
  ) {
    slots.add('morning');
  }
  if (
    /\b(dopahar|dupur|afternoon|lunch)\b/i.test(clauseLower) ||
    /(दोपहर|দুপুর)/.test(clauseLower)
  ) {
    slots.add('afternoon');
  }
  if (
    /\b(raat|rate|raate|shaam|sondha|bikel|night|evening|hs|sone)\b/i.test(clauseLower) ||
    /(रात|शाम|রাত|রাতে|সন্ধ্যা|বিকেল)/.test(clauseLower)
  ) {
    slots.add('night');
  }

  const morningTime = clauseLower.match(/\bsubah\s*(\d{1,2})(?::(\d{2}))?/i);
  if (morningTime) {
    customTimes.morning = `${morningTime[1]}:${morningTime[2] ?? '00'} AM`;
  }
  const afternoonTime = clauseLower.match(/\bdopahar\s*(\d{1,2})(?::(\d{2}))?/i);
  if (afternoonTime) {
    customTimes.afternoon = `${afternoonTime[1]}:${afternoonTime[2] ?? '00'} PM`;
  }
  const nightTime = clauseLower.match(/\b(?:raat|shaam)\s*(?:ko\s*)?(\d{1,2})(?::(\d{2}))?/i);
  if (nightTime && Number(nightTime[1]) <= 12) {
    customTimes.night = `${nightTime[1]}:${nightTime[2] ?? '00'} PM`;
  }

  const explicitSlots = slots.size > 0;
  if (!explicitSlots) {
    slots.add('morning');
  }

  const orderedSlots: TimeSlot[] = (['morning', 'afternoon', 'night'] as TimeSlot[]).filter(
    (s) => slots.has(s)
  );
  return { slots: orderedSlots, customTimes, explicitSlots };
}

function extractFoodRule(
  clauseLower: string,
  knowledge: DrugKnowledgeEntry | null
): FoodRule {
  if (
    /\b(khaali pet|khali pet|khali pete|empty stomach|subah bina khaye)\b/i.test(clauseLower) ||
    /(खाली\s*पेट|খালি\s*পেটে)/.test(clauseLower)
  ) {
    return 'empty_stomach';
  }
  if (
    /\b(khane se pehle|khane ke pehle|khawar age|khabarer age|before food|before meal)\b/i.test(
      clauseLower
    ) ||
    /(खाने\s*से\s*पहले|खाने\s*के\s*पहले|খাওয়ার\s*আগে|খাবারের\s*আগে)/.test(clauseLower)
  ) {
    return 'before_food';
  }
  if (
    /\b(khane ke baad|khana khane ke baad|khawar por|khabar por|khabarer por|after food|after meal)\b/i.test(
      clauseLower
    ) ||
    /(खाने\s*के\s*बाद|খাওয়ার\s*পর|খাবারের\s*পর)/.test(clauseLower)
  ) {
    return 'after_food';
  }
  return knowledge?.typicalFoodRule ?? 'after_food';
}

function extractDurationDays(clauseLower: string): {
  days: number;
  explicitDuration: boolean;
} {
  const dayMatch = clauseLower.match(/(\d+)\s*(?:din|dino|day|days|দিন|दिन)/i);
  if (dayMatch) {
    return { days: Math.max(1, Math.min(180, Number.parseInt(dayMatch[1], 10))), explicitDuration: true };
  }
  const weekMatch = clauseLower.match(/(\d+)\s*(?:hafte|soptaho|week|weeks|সপ্তাহ|हफ्ते)/i);
  if (weekMatch) {
    return { days: Math.max(1, Number.parseInt(weekMatch[1], 10) * 7), explicitDuration: true };
  }
  const monthMatch = clauseLower.match(/(\d+)\s*(?:mahine|mahina|maas|month|months|মাস|महीने|महीना)/i);
  if (monthMatch) {
    return { days: Math.max(1, Number.parseInt(monthMatch[1], 10) * 30), explicitDuration: true };
  }
  return { days: 7, explicitDuration: false };
}

function extractDosePerSlot(clauseLower: string): {
  dosePerSlot: string;
  tabletsPerSlot: number;
} {
  if (/\b(aadhi|half|0\.5)\s*(?:goli|tablet|tab)?\b/i.test(clauseLower)) {
    return { dosePerSlot: '1/2 tablet', tabletsPerSlot: 0.5 };
  }
  if (/\b(do|2)\s*(?:goli|tablet|tablets|tab)\b/i.test(clauseLower)) {
    return { dosePerSlot: '2 tablets', tabletsPerSlot: 2 };
  }
  return { dosePerSlot: '1 tablet', tabletsPerSlot: 1 };
}

function buildFallbackDrugName(clause: string): string {
  const firstWord = clause
    .replace(/[^a-zA-Z0-9\s-]/g, ' ')
    .trim()
    .split(/\s+/)[0];
  if (!firstWord || firstWord.length < 2) {
    return 'Unknown Medicine';
  }
  return firstWord.charAt(0).toUpperCase() + firstWord.slice(1);
}

function assessConfidence(params: {
  knowledge: DrugKnowledgeEntry | null;
  numericValue: number | null;
  explicitStrength: boolean;
  explicitSlots: boolean;
  explicitDuration: boolean;
}): { confidence: ConfidenceLevel; reason?: string } {
  const { knowledge, numericValue, explicitStrength, explicitSlots, explicitDuration } = params;

  if (!knowledge) {
    return {
      confidence: 'low',
      reason: 'Drug name not matched in Indian OPD glossary — verify spelling & dose before sending.',
    };
  }

  if (numericValue !== null) {
    const [minMg, maxMg] = knowledge.validStrengthRangeMg;
    if (numericValue < minMg || numericValue > maxMg) {
      return {
        confidence: 'low',
        reason: `Unusual strength (${numericValue}) for ${knowledge.canonicalName} (typical ${minMg}–${maxMg}). Confirm before sending.`,
      };
    }
  }

  if (!explicitStrength) {
    return {
      confidence: 'medium',
      reason: `Strength omitted; defaulted to ${knowledge.defaultStrength}. Verify on screen.`,
    };
  }

  if (!explicitSlots || !explicitDuration) {
    return {
      confidence: 'medium',
      reason: `${!explicitSlots ? 'Timing defaulted to morning' : 'Duration defaulted to 7 days'}. Confirm if intended.`,
    };
  }

  return { confidence: 'high' };
}

/**
 * Zero-key deterministic parser for code-mixed Indian clinical prescriptions.
 */
export function parseDoctorDictation(rawTranscript: string): ParseResult {
  const trimmed = normalizeIndicDigits(rawTranscript).trim();
  if (!trimmed) {
    return {
      rawTranscript,
      cleanedTranscript: '',
      items: [],
      hasLowConfidence: false,
      parseMode: 'local_zero_key',
    };
  }

  const rawClauses = splitIntoMedicineClauses(trimmed);
  const cleanedClauses: string[] = [];
  const items: PrescriptionItem[] = [];

  for (const rawClause of rawClauses) {
    const { resolved } = resolveClauseSelfCorrection(rawClause);
    cleanedClauses.push(resolved);
    const lower = resolved.toLowerCase();

    const { entry } = findDrugInKnowledge(lower);
    const { strength, numericValue, explicitlyDetected } = extractStrength(resolved, entry);
    const { slots, customTimes, explicitSlots } = extractSlotsAndCustomTimes(lower);
    const foodRule = extractFoodRule(lower, entry);
    const { days, explicitDuration } = extractDurationDays(lower);
    const { dosePerSlot, tabletsPerSlot } = extractDosePerSlot(lower);

    const { confidence, reason } = assessConfidence({
      knowledge: entry,
      numericValue,
      explicitStrength: explicitlyDetected,
      explicitSlots,
      explicitDuration,
    });

    const drugName = entry ? entry.canonicalName : buildFallbackDrugName(resolved);
    const totalPills = Math.ceil(slots.length * tabletsPerSlot * days);

    items.push({
      id: makeId('rx'),
      drugName,
      strength,
      purpose: entry
        ? entry.purpose
        : {
            hi: 'डॉक्टर के बताए अनुसार स्वास्थ्य के लिए',
            bn: 'ডাক্তারের পরামর্শ অনুযায়ী',
            en: 'Prescribed medication (verify purpose with doctor)',
          },
      precautions: entry
        ? entry.precautions
        : {
            hi: 'कृपया डॉक्टर के बताए समय और खुराक का पालन करें।',
            bn: 'অনুগ্রহ করে ডাক্তারের নির্দেশিত সময় ও মাত্রা মেনে চলুন।',
            en: 'Follow exact doctor dosage and report any discomfort.',
          },
      slots,
      customTimes,
      dosePerSlot,
      tabletsPerSlot,
      foodRule,
      durationDays: days,
      remainingPills: totalPills,
      confidence,
      confidenceReason: reason,
      source: 'doctor',
      confirmedAt: new Date().toISOString(),
    });
  }

  return {
    rawTranscript,
    cleanedTranscript: cleanedClauses.join('. '),
    items,
    hasLowConfidence: items.some((item) => item.confidence === 'low'),
    parseMode: 'local_zero_key',
  };
}

/**
 * Parses a patient's spoken self-added medicine and generates a mother-tongue confirmation prompt.
 */
export function parsePatientAddMedicine(
  utterance: string,
  language: LanguageCode
): {
  item: PrescriptionItem;
  readbackPrompt: string;
} {
  const parsed = parseDoctorDictation(utterance);
  const first = parsed.items[0];
  const explicitDrugNamed = INDIAN_DRUG_KNOWLEDGE.some((entry) =>
    entry.aliases
      .filter(
        (a) =>
          ![
            'bp',
            'blood pressure',
            'sugar',
            'diabetes',
            'gas',
            'acidity',
            'bukhar',
            'fever',
            'cholesterol',
            'thyroid',
          ].includes(a)
      )
      .some((alias) => new RegExp(`\\b${alias}\\b`, 'i').test(utterance))
  );

  const genericCategoryName = /\b(bp|blood pressure)\b/i.test(utterance)
    ? 'BP Medicine (Self-Added)'
    : /\b(sugar|diabetes)\b/i.test(utterance)
      ? 'Sugar Medicine (Self-Added)'
      : /\b(thyroid)\b/i.test(utterance)
        ? 'Thyroid Medicine (Self-Added)'
        : /\b(gas|acidity)\b/i.test(utterance)
          ? 'Acidity Medicine (Self-Added)'
          : null;

  const resolvedName =
    explicitDrugNamed && first
      ? first.drugName
      : genericCategoryName ??
        (first?.drugName && first.drugName !== 'Meri'
          ? first.drugName
          : 'Daily Medicine (Self-Added)');

  const baseItem: PrescriptionItem = first
    ? {
        ...first,
        drugName: resolvedName,
        strength: explicitDrugNamed ? first.strength : '1 tablet',
        source: 'patient_self_added',
        confidence: 'medium',
      }
    : {
        id: makeId('self_rx'),
        drugName: resolvedName,
        strength: '1 tablet',
        purpose: {
          hi: 'आपकी रोज़ की दवाई',
          bn: 'আপনার প্রতিদিনের ওষুধ',
          en: 'Your daily self-added medicine',
        },
        precautions: {
          hi: 'डॉक्टर से अगली विज़िट में इसकी पुष्टि कर लें।',
          bn: 'পরবর্তী ভিজিটে ডাক্তারের সাথে এটি নিশ্চিত করে নিন।',
          en: 'Confirm this medicine with your doctor on your next visit.',
        },
        slots: ['morning'],
        dosePerSlot: '1 tablet',
        tabletsPerSlot: 1,
        foodRule: 'after_food',
        durationDays: 15,
        remainingPills: 15,
        confidence: 'medium',
        source: 'patient_self_added',
        confirmedAt: new Date().toISOString(),
      };

  const timesSummary = baseItem.slots
    .map((slot) => baseItem.customTimes?.[slot] ?? SLOT_LABELS[slot][language])
    .join(', ');
  const foodLabel = FOOD_RULE_LABELS[baseItem.foodRule][language];

  const readbackPrompt =
    language === 'hi'
      ? `आपने बताया: ${baseItem.drugName}, समय: ${timesSummary} (${foodLabel}), ${baseItem.durationDays} दिन। क्या मैं इसे सेव कर दूं? "हाँ" बोलें।`
      : language === 'bn'
        ? `আপনি বলেছেন: ${baseItem.drugName}, সময়: ${timesSummary} (${foodLabel}), ${baseItem.durationDays} দিন। আমি কি এটি সেভ করব? "হ্যাঁ" বলুন।`
        : `I heard: ${baseItem.drugName}, times: ${timesSummary} (${foodLabel}) for ${baseItem.durationDays} days. Should I save this? Say "Yes".`;

  return { item: baseItem, readbackPrompt };
}

/**
 * Optional Gemini enhancement wrapper. Never blocks startup: returns local zero-key engine when key is absent.
 */
export async function parsePrescriptionWithOptionalKey(
  rawTranscript: string,
  optionalApiKey?: string
): Promise<{
  parseResult: ParseResult;
  statusMessage: string;
}> {
  const localResult = parseDoctorDictation(rawTranscript);
  const trimmedKey = optionalApiKey?.trim();

  if (!trimmedKey) {
    return {
      parseResult: localResult,
      statusMessage: 'Optional AI key not set — parsed locally with built-in zero-key Indian Rx engine.',
    };
  }

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
        trimmedKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: `Normalize this code-mixed Indian medical prescription into concise semicolon-separated clauses with English drug name, strength, timing (subah/dopahar/raat), food rule (khaali pet/khane ke baad), and duration in din. Keep only final self-corrected instructions. Input: "${rawTranscript}"`,
                },
              ],
            },
          ],
        }),
      }
    );

    if (!response.ok) {
      return {
        parseResult: localResult,
        statusMessage: `Optional Gemini key returned HTTP ${response.status} — seamlessly fell back to local zero-key parser.`,
      };
    }

    const payload = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const normalizedText = payload.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!normalizedText) {
      return {
        parseResult: localResult,
        statusMessage: 'Optional Gemini response empty — used local zero-key parser.',
      };
    }

    const enhanced = parseDoctorDictation(normalizedText);
    return {
      parseResult: {
        ...enhanced,
        rawTranscript,
        parseMode: enhanced.items.length > 0 ? 'gemini_optional' : 'local_zero_key',
      },
      statusMessage: 'Parsed using optional Gemini normalization + Indian clinical safety checks.',
    };
  } catch {
    return {
      parseResult: localResult,
      statusMessage: 'Network unavailable for optional AI key — used local zero-key Indian Rx parser.',
    };
  }
}

export function getSlotClockLabel(slot: TimeSlot, customTimes?: Partial<Record<TimeSlot, string>>): string {
  return customTimes?.[slot] ?? SLOT_CLOCK_LABELS[slot];
}
