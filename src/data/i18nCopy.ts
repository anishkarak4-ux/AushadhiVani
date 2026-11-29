import type { FoodRule, LanguageCode, TimeSlot } from '../types/aushadhi';

export const LANGUAGE_LABELS: Record<LanguageCode, { name: string; native: string; speechLocale: string }> = {
  hi: { name: 'Hindi', native: 'हिन्दी', speechLocale: 'hi-IN' },
  bn: { name: 'Bengali', native: 'বাংলা', speechLocale: 'bn-IN' },
  en: { name: 'English (India)', native: 'English', speechLocale: 'en-IN' },
};

export const SLOT_LABELS: Record<TimeSlot, Record<LanguageCode, string>> = {
  morning: { hi: 'सुबह (9:00 AM)', bn: 'সকাল (9:00 AM)', en: 'Morning (9:00 AM)' },
  afternoon: { hi: 'दोपहर (2:00 PM)', bn: 'দুপুর (2:00 PM)', en: 'Afternoon (2:00 PM)' },
  night: { hi: 'रात (9:00 PM)', bn: 'রাত (9:00 PM)', en: 'Night (9:00 PM)' },
};

export const FOOD_RULE_LABELS: Record<FoodRule, Record<LanguageCode, string>> = {
  before_food: { hi: 'खाने से पहले', bn: 'খাবারের আগে', en: 'Before food' },
  after_food: { hi: 'खाने के बाद', bn: 'খাবারের পর', en: 'After food' },
  empty_stomach: { hi: 'सुबह खाली पेट', bn: 'খালি পেটে', en: 'Empty stomach' },
  with_water: { hi: 'सादे पानी के साथ', bn: 'সাধারণ জলের সাথে', en: 'With plain water' },
};

export const PATIENT_VOICE_COPY: Record<
  LanguageCode,
  {
    noPrescription: string;
    introPrefix: string;
    reminderAsk: (drug: string, strength: string, dose: string, foodRule: string, slotLabel: string) => string;
    takenAck: (slotWord: string) => string;
    snoozeAck: string;
    unclearPrompt: string;
    outOfScopeRefusal: string;
    addMedConfirmQuestion: (drug: string, timesText: string) => string;
    addMedSavedAck: (drug: string) => string;
    addMedCancelledAck: string;
    noLowStock: string;
  }
> = {
  hi: {
    noPrescription: 'अभी कोई पर्चा नहीं मिला है। कृपया डॉक्टर से पर्चा भिजवाएं।',
    introPrefix: 'नमस्ते। आपके डॉक्टर ने यह दवाइयां लिखी हैं:',
    reminderAsk: (drug, strength, dose, foodRule, slotLabel) =>
      `${slotLabel} का समय हो गया है। ${foodRule}, ${drug} ${strength} की ${dose} लेनी है। क्या आपने दवाई खा ली? बोलें "खा ली" या "बाद में"।`,
    takenAck: (slotWord) => `ठीक है, ${slotWord} की दवाई नोट हो गई। अपना ध्यान रखें।`,
    snoozeAck: 'ठीक है, 15 मिनट बाद फिर याद दिलाऊंगा।',
    unclearPrompt: 'आवाज़ साफ नहीं आई, कृपया माइक के पास दोबारा बोलिए — "खा ली" या "बाद में"।',
    outOfScopeRefusal: 'यह जानकारी आपके डॉक्टर के पर्चे में नहीं है। कृपया बदलाव के लिए अपने डॉक्टर से पूछें।',
    addMedConfirmQuestion: (drug, timesText) =>
      `आपने बताया: ${drug}, ${timesText}। क्या मैं इसे आपके शेड्यूल में सेव कर दूं? "हाँ" बोलें।`,
    addMedSavedAck: (drug) => `ठीक है, ${drug} आपके रोज़ के शेड्यूल में जुड़ गई है।`,
    addMedCancelledAck: 'ठीक है, यह दवाई सेव नहीं की गई।',
    noLowStock: 'सभी दवाइयों का स्टॉक पर्याप्त है।',
  },
  bn: {
    noPrescription: 'এখনো কোনো প্রেসক্রিপশন আসেনি। অনুগ্রহ করে ডাক্তারের কাছ থেকে পাঠান।',
    introPrefix: 'নমস্কার। আপনার ডাক্তারবাবু এই ওষুধগুলো দিয়েছেন:',
    reminderAsk: (drug, strength, dose, foodRule, slotLabel) =>
      `${slotLabel} হয়ে গেছে। ${foodRule}, ${drug} ${strength} এর ${dose} খেতে হবে। আপনি কি ওষুধ খেয়েছেন? বলুন "খেয়েছি" বা "পরে"।`,
    takenAck: (slotWord) => `ঠিক আছে, ${slotWord}-এর ওষুধ নোট করা হয়েছে। সুস্থ থাকুন।`,
    snoozeAck: 'ঠিক আছে, ১৫ মিনিট পর আবার মনে করিয়ে দেব।',
    unclearPrompt: 'আওয়াজ স্পষ্ট শোনা যায়নি, অনুগ্রহ করে আবার বলুন — "খেয়েছি" বা "পরে"।',
    outOfScopeRefusal: 'এই তথ্যটি আপনার ডাক্তারের প্রেসক্রিপশনে নেই। দয়া করে ডাক্তারের সাথে কথা বলুন।',
    addMedConfirmQuestion: (drug, timesText) =>
      `আপনি বলেছেন: ${drug}, ${timesText}। আমি কি এটি সেভ করব? "হ্যাঁ" বলুন।`,
    addMedSavedAck: (drug) => `ঠিক আছে, ${drug} আপনার দৈনিক তালিকায় যোগ করা হয়েছে।`,
    addMedCancelledAck: 'ঠিক আছে, এটি সেভ করা হয়নি।',
    noLowStock: 'সব ওষুধের স্টক পর্যাপ্ত রয়েছে।',
  },
  en: {
    noPrescription: 'No prescription has been received yet. Please ask your doctor to send it.',
    introPrefix: 'Hello. Here is your doctor-confirmed medicine plan:',
    reminderAsk: (drug, strength, dose, foodRule, slotLabel) =>
      `It is ${slotLabel}. Please take ${dose} of ${drug} ${strength}, ${foodRule}. Have you taken it? Say "Taken" or "Later".`,
    takenAck: (slotWord) => `Got it, your ${slotWord} dose has been logged. Take care.`,
    snoozeAck: 'Okay, I will remind you again in 15 minutes.',
    unclearPrompt: 'Could not hear clearly. Please repeat once: say "Taken" or "Later".',
    outOfScopeRefusal:
      'That detail is not in your confirmed prescription. Please check directly with your doctor.',
    addMedConfirmQuestion: (drug, timesText) =>
      `I heard: ${drug}, ${timesText}. Should I save this to your daily schedule? Say "Yes".`,
    addMedSavedAck: (drug) => `Saved. ${drug} has been added to your daily schedule.`,
    addMedCancelledAck: 'Okay, I did not save that medicine.',
    noLowStock: 'All medicines have sufficient stock.',
  },
};
