import { FOOD_RULE_LABELS, PATIENT_VOICE_COPY, SLOT_LABELS } from '../data/i18nCopy';
import type { GroundedAnswer, LanguageCode, PrescriptionItem } from '../types/aushadhi';

export type DoseReplyIntent = 'taken' | 'snooze' | 'unclear';
export type BinaryIntent = 'yes' | 'no' | 'unclear';

const TAKEN_PATTERNS = [
  /\b(kha\s*li|kha\s*liya|khali|le\s*li|le\s*liya|ho\s*gaya|ho\s*gayi|done|taken|yes|haan|ha|han|ji)\b/i,
  /\b(kheye\s*niyechi|kheyechi|niyechi|hae|hya)\b/i,
  /(खा\s*ली|खा\s*लिया|ले\s*ली|हो\s*गया|हाँ|খেয়েছি|নিয়েছি|হ্যাঁ)/,
];

const SNOOZE_PATTERNS = [
  /\b(baad\s*mein|baad\s*me|abhi\s*nahi|thodi\s*der|later|snooze|not\s*now|wait|15\s*min)\b/i,
  /\b(pore\s*khabo|ekhon\s*na|pore)\b/i,
  /(बाद\s*में|अभी\s*नहीं|थोड़ी\s*देर|পরে|এখন\s*না)/,
];

const NO_PATTERNS = [
  /\b(nahi|nahin|no|cancel|mat|na|naa|stop)\b/i,
  /(नहीं|मत|না)/,
];

export function classifyDoseReply(utterance: string): DoseReplyIntent {
  const cleaned = utterance.trim();
  if (cleaned.length < 2) {
    return 'unclear';
  }
  if (SNOOZE_PATTERNS.some((rx) => rx.test(cleaned))) {
    return 'snooze';
  }
  if (TAKEN_PATTERNS.some((rx) => rx.test(cleaned))) {
    return 'taken';
  }
  return 'unclear';
}

export function classifyYesNo(utterance: string): BinaryIntent {
  const cleaned = utterance.trim();
  if (cleaned.length < 2) {
    return 'unclear';
  }
  if (NO_PATTERNS.some((rx) => rx.test(cleaned))) {
    return 'no';
  }
  if (TAKEN_PATTERNS.some((rx) => rx.test(cleaned))) {
    return 'yes';
  }
  return 'unclear';
}

export function buildPrescriptionReadout(
  items: PrescriptionItem[],
  language: LanguageCode
): string {
  const copy = PATIENT_VOICE_COPY[language];
  if (items.length === 0) {
    return copy.noPrescription;
  }

  const lines = items.map((item, idx) => {
    const slotText = item.slots
      .map((slot) => item.customTimes?.[slot] ?? SLOT_LABELS[slot][language])
      .join(', ');
    const foodText = FOOD_RULE_LABELS[item.foodRule][language];

    if (language === 'hi') {
      return `दवाई ${idx + 1}: ${item.drugName} ${item.strength}। यह ${item.purpose.hi}। इसे ${slotText}, ${foodText} लेना है। सावधानी: ${item.precautions.hi}`;
    }
    if (language === 'bn') {
      return `ওষুধ ${idx + 1}: ${item.drugName} ${item.strength}। এটি ${item.purpose.bn}। এটি ${slotText}, ${foodText} খাবেন। সতর্কতা: ${item.precautions.bn}`;
    }
    return `Medicine ${idx + 1}: ${item.drugName} ${item.strength}. Purpose: ${item.purpose.en}. Take ${item.dosePerSlot} at ${slotText}, ${foodText}. Note: ${item.precautions.en}`;
  });

  return `${copy.introPrefix} ${lines.join(' ')}`;
}

/**
 * Strictly grounds patient voice Q&A in the confirmed prescription record.
 * Never invents medical advice, alters dosages, or answers out-of-scope questions.
 */
export function answerPatientQuestion(
  question: string,
  items: PrescriptionItem[],
  language: LanguageCode
): GroundedAnswer {
  const copy = PATIENT_VOICE_COPY[language];
  const lower = question.trim().toLowerCase();

  if (!lower || items.length === 0) {
    return {
      answered: false,
      spokenText: items.length === 0 ? copy.noPrescription : copy.unclearPrompt,
      displayText: items.length === 0 ? copy.noPrescription : copy.unclearPrompt,
      matchedDrugs: [],
    };
  }

  // Explicitly refuse unsafe or out-of-record medical change requests
  if (
    /\b(stop|band|double|extra|increase|decrease|badha|kam|change|replace|new medicine|pregnant|alcohol|headache|chest pain)\b/i.test(
      lower
    )
  ) {
    return {
      answered: false,
      spokenText: copy.outOfScopeRefusal,
      displayText: copy.outOfScopeRefusal,
      matchedDrugs: [],
    };
  }

  // Match specific drug if named, otherwise apply to all confirmed prescription items
  const namedItems = items.filter((item) => {
    const base = item.drugName.toLowerCase();
    return (
      lower.includes(base) ||
      (base === 'amlodipine' && (lower.includes('amlo') || lower.includes('bp'))) ||
      (base === 'metformin' && lower.includes('sugar')) ||
      (base === 'levothyroxine' && lower.includes('thyroid'))
    );
  });

  const targetItems = namedItems.length > 0 ? namedItems : items;
  const matchedDrugs = targetItems.map((i) => i.drugName);

  // Food timing intent ("khaali pet", "khane ke baad", "empty stomach")
  if (/(khaali|khali|pet|khane|khana|food|meal|empty|stomach|breakfast|খালি|খাবার)/i.test(lower)) {
    const text = targetItems
      .map((item) => {
        const rule = FOOD_RULE_LABELS[item.foodRule][language];
        if (language === 'hi') {
          return `${item.drugName} ${item.strength}: इसे ${rule} लेना है। (${item.precautions.hi})`;
        }
        if (language === 'bn') {
          return `${item.drugName} ${item.strength}: এটি ${rule} খেতে হবে। (${item.precautions.bn})`;
        }
        return `${item.drugName} ${item.strength}: take ${rule}. (${item.precautions.en})`;
      })
      .join(' ');
    return { answered: true, spokenText: text, displayText: text, matchedDrugs };
  }

  // Purpose intent ("kis liye", "kaam", "purpose", "what is", "কিসের জন্য")
  if (/(kis liye|kaam|kya karti|purpose|for what|why|use|কিসের|কাজ)/i.test(lower)) {
    const text = targetItems
      .map((item) => {
        if (language === 'hi') {
          return `${item.drugName} ${item.strength} ${item.purpose.hi}।`;
        }
        if (language === 'bn') {
          return `${item.drugName} ${item.strength} ${item.purpose.bn}।`;
        }
        return `${item.drugName} ${item.strength}: ${item.purpose.en}.`;
      })
      .join(' ');
    return { answered: true, spokenText: text, displayText: text, matchedDrugs };
  }

  // Stock / remaining pills intent ("kitni goli", "bachi", "stock", "left")
  if (/(kitni goli|bachi|stock|remaining|left|khatam|কটা|বাকি)/i.test(lower)) {
    const text = targetItems
      .map((item) => {
        if (language === 'hi') {
          return `${item.drugName} की ${item.remainingPills} गोलियां बची हैं।`;
        }
        if (language === 'bn') {
          return `${item.drugName}-এর ${item.remainingPills}টি ওষুধ বাকি আছে।`;
        }
        return `${item.drugName} has ${item.remainingPills} tablets remaining.`;
      })
      .join(' ');
    return { answered: true, spokenText: text, displayText: text, matchedDrugs };
  }

  // Timing / schedule / precaution intent
  if (/(kab|time|kitni baar|when|schedule|timing|subah|raat|कब|কখন|precaution|sawdhani)/i.test(lower)) {
    const text = targetItems
      .map((item) => {
        const slotText = item.slots
          .map((s) => item.customTimes?.[s] ?? SLOT_LABELS[s][language])
          .join(', ');
        const foodText = FOOD_RULE_LABELS[item.foodRule][language];
        if (language === 'hi') {
          return `${item.drugName} ${item.strength}: ${slotText}, ${foodText}। ${item.precautions.hi}`;
        }
        if (language === 'bn') {
          return `${item.drugName} ${item.strength}: ${slotText}, ${foodText}। ${item.precautions.bn}`;
        }
        return `${item.drugName} ${item.strength}: ${slotText}, ${foodText}. ${item.precautions.en}`;
      })
      .join(' ');
    return { answered: true, spokenText: text, displayText: text, matchedDrugs };
  }

  return {
    answered: false,
    spokenText: copy.outOfScopeRefusal,
    displayText: copy.outOfScopeRefusal,
    matchedDrugs: [],
  };
}
