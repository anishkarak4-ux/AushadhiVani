import { FOOD_RULE_LABELS, PATIENT_VOICE_COPY, SLOT_LABELS } from '../data/i18nCopy';
import { INDIAN_DRUG_KNOWLEDGE } from '../data/indianGlossary';
import type { GroundedAnswer, LanguageCode, PrescriptionItem } from '../types/aushadhi';

export type DoseReplyIntent = 'taken' | 'snooze' | 'unclear';
export type BinaryIntent = 'yes' | 'no' | 'unclear';

const TAKEN_PATTERNS = [
  /\b(kha\s*li|kha\s*liya|khali|le\s*li|le\s*liya|ho\s*gaya|ho\s*gayi|done|taken|yes|haan|ha|han|ji)\b/i,
  /\b(kheye\s*niyechi|kheyechi|niyechi|hae|hya)\b/i,
  /(खा\s*ली|खा\s*लिया|ले\s*ली|ले\s*लिया|हो\s*गया|हो\s*गई|हां|हाँ|जी\s*हां|খেয়েছি|খেয়ে\s*নিয়েছি|খেয়ে\s*ফেলেছি|খেয়ে\s*নিলাম|খাইছি|নিয়েছি|নিয়ে\s*নিয়েছি|হয়ে\s*গেছে|হয়েছে|হ্যাঁ)/,
];

const SNOOZE_PATTERNS = [
  /\b(baad\s*mein|baad\s*me|abhi\s*nahi|thodi\s*der|later|snooze|not\s*now|wait|15\s*min)\b/i,
  /\b(pore\s*khabo|ekhon\s*na|pore)\b/i,
  /(बाद\s*में|अभी\s*नहीं|थोड़ी\s*देर|रुको|পরে|পরে\s*খাব|একটু\s*পরে|এখন\s*না)/,
];

const NO_PATTERNS = [
  /\b(nahi|nahin|no|cancel|mat|na|naa|stop)\b/i,
  /(नहीं|नही|मत|না)/,
];

const DRUG_SCRIPT_ALIASES: Record<string, string[]> = {
  metformin: [
    'metformin',
    'metform',
    'glycomet',
    'sugar',
    'diabetes',
    'मेटफॉर्मिन',
    'मेटफार्मिन',
    'मेटफोरमिन',
    'ग्लाइकोमेट',
    'शुगर',
    'डायबिटीज',
    'मधुमेह',
    'মেটফরমিন',
    'মেটফর্মিন',
    'সুগার',
    'ডায়াবেটিস',
  ],
  amlodipine: [
    'amlodipine',
    'amlo',
    'stamlo',
    'amlokind',
    'bp',
    'blood pressure',
    'एमलोडिपिन',
    'एमलोडिपाइन',
    'अमलोडिपिन',
    'अम्लोडिपिन',
    'बीपी',
    'ब्लड प्रेशर',
    'प्रेशर',
    'অ্যামলোডিপিন',
    'এমলোডিপিন',
    'অ্যামলোডিপাইন',
    'প্রেসার',
    'রক্তচাপ',
  ],
  glimepiride: ['glimepiride', 'amaryl', 'ग्लिमेपिराइड', 'গ্লিমেপিরাইড'],
  telmisartan: ['telmisartan', 'telma', 'टेलमिसार्टन', 'टेलमा', 'টেলমিসার্টান'],
  atorvastatin: ['atorvastatin', 'atorva', 'cholesterol', 'एटोरवास्टेटिन', 'कोलेस्ट्रॉल', 'কোলেস্টেরল'],
  levothyroxine: [
    'levothyroxine',
    'thyroxine',
    'thyronorm',
    'eltroxin',
    'thyroid',
    'थायरॉनॉर्म',
    'थायरोनॉर्म',
    'थायरॉइड',
    'थायरॉयड',
    'থাইরয়েড',
  ],
  pantoprazole: [
    'pantoprazole',
    'pantocid',
    'pan 40',
    'pan-d',
    'gas',
    'acidity',
    'पैंटोप्राजोल',
    'पैन',
    'गैस',
    'एसिडिटी',
    'গ্যাস',
    'অ্যাসিডিটি',
  ],
  paracetamol: [
    'paracetamol',
    'dolo',
    'crocin',
    'calpol',
    'fever',
    'bukhar',
    'पैरासिटामोल',
    'डोलो',
    'बुखार',
    'প্যারাসিটামল',
    'জ্বর',
  ],
  ecosprin: ['ecosprin', 'aspirin', 'disprin', 'इकोस्प्रिन', 'एस्पिरिन', 'ইকোস্প্রিন'],
};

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

function matchesItemInQuestion(questionLower: string, item: PrescriptionItem): boolean {
  const base = item.drugName.toLowerCase();
  if (questionLower.includes(base)) return true;

  const aliases = DRUG_SCRIPT_ALIASES[base] ?? [];
  if (aliases.some((alias) => questionLower.includes(alias))) return true;

  // Match custom self-added category names (e.g. "BP Medicine (Self-Added)")
  if (base.includes('bp') && /(bp|blood pressure|बीपी|ब्लड प्रेशर|প্রেসার)/i.test(questionLower)) {
    return true;
  }
  if (base.includes('sugar') && /(sugar|diabetes|शुगर|ডায়াবেটিস|সুগার)/i.test(questionLower)) {
    return true;
  }
  return false;
}

function mentionsUnprescribedDrug(
  questionLower: string,
  confirmedItems: PrescriptionItem[]
): boolean {
  const confirmedBases = new Set(confirmedItems.map((i) => i.drugName.toLowerCase()));
  for (const entry of INDIAN_DRUG_KNOWLEDGE) {
    const canonicalLower = entry.canonicalName.toLowerCase();
    if (confirmedBases.has(canonicalLower)) continue;

    const specificAliases = [
      ...entry.aliases,
      ...(DRUG_SCRIPT_ALIASES[canonicalLower] ?? []),
    ].filter(
      (a) =>
        ![
          'bp',
          'blood pressure',
          'sugar',
          'diabetes',
          'gas',
          'acidity',
          'fever',
          'bukhar',
          'cholesterol',
          'thyroid',
        ].includes(a)
    );

    if (specificAliases.some((alias) => questionLower.includes(alias.toLowerCase()))) {
      return true;
    }
  }
  return false;
}

/**
 * Strictly grounds patient voice Q&A in the confirmed prescription record.
 * Understands English, Roman Hinglish, Hindi (Devanagari), and Bengali speech transcripts,
 * and refuses dose-change requests or drugs not on record.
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

  // Explicitly refuse unsafe dose modifications, stopping meds, or medical emergencies
  if (
    /\b(stop|double|extra|increase|decrease|badha|kam kar|change|replace|new medicine|pregnant|alcohol|chest pain)\b/i.test(
      lower
    ) ||
    /(बंद\s*कर|रोक\s*द|दोगुन|डबल|बढ़ा|कम\s*कर|बदल\s*द|शराब|सीने\s*में\s*दर्द|বন্ধ\s*কর|বাড়ি|কমিয়ে|মদ|বুকে\s*ব্যথা)/.test(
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

  // Refuse if patient asks about an explicit medicine NOT on their confirmed prescription
  if (mentionsUnprescribedDrug(lower, items)) {
    return {
      answered: false,
      spokenText: copy.outOfScopeRefusal,
      displayText: copy.outOfScopeRefusal,
      matchedDrugs: [],
    };
  }

  // Match specific prescribed drug if named, otherwise apply to all confirmed prescription items
  const namedItems = items.filter((item) => matchesItemInQuestion(lower, item));
  const targetItems = namedItems.length > 0 ? namedItems : items;
  const matchedDrugs = targetItems.map((i) => i.drugName);

  // 1. Food timing intent ("khaali pet", "khane ke baad", "खाली पेट", "খালি পেট")
  if (
    /(khaali|khali|pet|khane|khana|food|meal|empty|stomach|breakfast|nashta|dinner|lunch)/i.test(
      lower
    ) ||
    /(खाली|पेट|खाना|खाने|खानी|भोजन|नाश्ता|फूड|मील|बिफोर|आफ्टर|খালি|পেট|খাবার|খাওয়ার)/.test(
      lower
    )
  ) {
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

  // 2. Purpose intent ("kis liye", "kaam", "किस लिए", "क्यों", "কিসের জন্য")
  if (
    /(kis\s*liye|kisliye|kaam|kya karti|purpose|for what|why|use|benefit|fayda|kya hai)/i.test(
      lower
    ) ||
    /(किस\s*लिए|किसलिए|किस\s*काम|क्या\s*काम|फायदा|इस्तेमाल|क्यों|इलाज|কিসের|কীসের|কি\s*জন্য|কী\s*জন্য|কাজ|কেন|উপকার)/.test(
      lower
    )
  ) {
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

  // 3. Stock / remaining pills / duration intent ("kitni goli", "bachi", "कितनी गोली", "বাকি")
  if (
    /(kitni\s*goli|bachi|bacha|stock|remaining|left|khatam|how many|kitne din|duration|days)/i.test(
      lower
    ) ||
    /(कितनी|कितना|कितने|बची|बचा|स्टॉक|खत्म|দিন|কটা|কত|কয়দিন|কদিন|বাকি|স্টক)/.test(lower)
  ) {
    const text = targetItems
      .map((item) => {
        if (language === 'hi') {
          return `${item.drugName} ${item.strength} की ${item.remainingPills} गोलियां बची हैं (${item.durationDays} दिन का कोर्स)।`;
        }
        if (language === 'bn') {
          return `${item.drugName} ${item.strength}-এর ${item.remainingPills}টি ওষুধ বাকি আছে (${item.durationDays} দিনের কোর্স)।`;
        }
        return `${item.drugName} ${item.strength} has ${item.remainingPills} tablets remaining (${item.durationDays}-day course).`;
      })
      .join(' ');
    return { answered: true, spokenText: text, displayText: text, matchedDrugs };
  }

  // 4. Timing / schedule / dosage / precaution intent
  if (
    /(kab|time|kitni baar|when|schedule|timing|subah|dopahar|shaam|raat|morning|afternoon|night|evening|precaution|sawdhani|dose|tablet|mg|power|strength|kaise)/i.test(
      lower
    ) ||
    /(कब|समय|टाइम|सुबह|दोपहर|शाम|रात|सावधानी|कैसे|डोज|खुराक|बजे|मॉर्निंग|नाइट|व्हेन|कখন|সকাল|দুপুর|রাত|বিকেল|সন্ধ্যা|কয়বার|কবার|সতর্কতা|কিভাবে|কীভাবে)/.test(
      lower
    )
  ) {
    const text = targetItems
      .map((item) => {
        const slotText = item.slots
          .map((s) => item.customTimes?.[s] ?? SLOT_LABELS[s][language])
          .join(', ');
        const foodText = FOOD_RULE_LABELS[item.foodRule][language];
        if (language === 'hi') {
          return `${item.drugName} ${item.strength}: ${item.dosePerSlot}, ${slotText}, ${foodText}। ${item.precautions.hi}`;
        }
        if (language === 'bn') {
          return `${item.drugName} ${item.strength}: ${slotText}, ${foodText}। ${item.precautions.bn}`;
        }
        return `${item.drugName} ${item.strength}: ${item.dosePerSlot} at ${slotText}, ${foodText}. ${item.precautions.en}`;
      })
      .join(' ');
    return { answered: true, spokenText: text, displayText: text, matchedDrugs };
  }

  // 5. General prescription inquiry (mentions a prescribed drug or asks about their medicines/prescription)
  const asksAboutOwnRx =
    namedItems.length > 0 ||
    /(medicine|medicines|tablet|tablets|pill|pills|prescription|rx|dawai|dava|goli|parcha|tell me|explain|which|what)/i.test(
      lower
    ) ||
    /(दवाई|दवाइयां|दवा|गोली|गोलियां|पर्चा|बताओ|बताइए|कौन|क्या|टेबलेट|मेडिसिन|प्रिस्क्रिप्शन|व्हाट|ओষুধ|ওষুধগুলো|প্রেসক্রিপশন|বলুন|কী)/.test(
      lower
    );

  if (asksAboutOwnRx) {
    const text = targetItems
      .map((item) => {
        const slotText = item.slots
          .map((s) => item.customTimes?.[s] ?? SLOT_LABELS[s][language])
          .join(', ');
        const foodText = FOOD_RULE_LABELS[item.foodRule][language];
        if (language === 'hi') {
          return `${item.drugName} ${item.strength}: ${item.purpose.hi}। समय: ${slotText}, ${foodText} (${item.remainingPills} गोलियां बची हैं)।`;
        }
        if (language === 'bn') {
          return `${item.drugName} ${item.strength}: ${item.purpose.bn}। সময়: ${slotText}, ${foodText} (${item.remainingPills}টি বাকি আছে)।`;
        }
        return `${item.drugName} ${item.strength}: ${item.purpose.en}. Take at ${slotText}, ${foodText} (${item.remainingPills} pills remaining).`;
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
