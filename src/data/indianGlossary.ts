import type { FoodRule, LocalizedText } from '../types/aushadhi';

export interface DrugKnowledgeEntry {
  canonicalName: string;
  aliases: string[];
  defaultStrength: string;
  validStrengthRangeMg: [number, number];
  typicalFoodRule: FoodRule;
  purpose: LocalizedText;
  precautions: LocalizedText;
}

export const INDIAN_DRUG_KNOWLEDGE: DrugKnowledgeEntry[] = [
  {
    canonicalName: 'Metformin',
    aliases: [
      'metformin',
      'metform',
      'glycomet',
      'glucophage',
      'sugar',
      'diabetes',
      'মেটফরমিন',
      'মেটফর্মিন',
      'मेटफॉर्मिन',
      'मेटफार्मिन',
    ],
    defaultStrength: '500 mg',
    validStrengthRangeMg: [250, 1000],
    typicalFoodRule: 'after_food',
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
  },
  {
    canonicalName: 'Amlodipine',
    aliases: [
      'amlodipine',
      'amlo',
      'amlokind',
      'stamlo',
      'amlopres',
      'bp',
      'blood pressure',
      'অ্যামলোডিপিন',
      'এমলোডিপিন',
      'অ্যামলোডিপাইন',
      'एमलोडिपिन',
      'एमलोडिपाइन',
    ],
    defaultStrength: '5 mg',
    validStrengthRangeMg: [2.5, 10],
    typicalFoodRule: 'after_food',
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
  },
  {
    canonicalName: 'Glimepiride',
    aliases: ['glimepiride', 'amaryl', 'glimy', 'gemer', 'গ্লিমেপিরাইড', 'ग्लिमेपिराइड'],
    defaultStrength: '1 mg',
    validStrengthRangeMg: [0.5, 4],
    typicalFoodRule: 'before_food',
    purpose: {
      hi: 'खाने के बाद बढ़ने वाली शुगर को कम करने के लिए',
      bn: 'খাবারের পর রক্তের সুগার কমানোর জন্য',
      en: 'Helps lower blood sugar spikes around meals',
    },
    precautions: {
      hi: 'यह गोली लेने के बाद खाना जरूर खाएं, वरना शुगर कम हो सकती है।',
      bn: 'এই ওষুধ খাওয়ার পর অবশ্যই খাবার খাবেন, নইলে সুগার কমে যেতে পারে।',
      en: 'Eat a meal soon after taking this tablet to prevent low blood sugar.',
    },
  },
  {
    canonicalName: 'Telmisartan',
    aliases: ['telmisartan', 'telma', 'telmikind', 'telsartan', 'টেলমিসার্টান', 'टेलमिसार्टन'],
    defaultStrength: '40 mg',
    validStrengthRangeMg: [20, 80],
    typicalFoodRule: 'after_food',
    purpose: {
      hi: 'हाई बीपी और किडनी की सुरक्षा के लिए',
      bn: 'উচ্চ রক্তচাপ কমাতে এবং কিডনির সুরক্ষায়',
      en: 'Lowers high blood pressure and protects kidney health',
    },
    precautions: {
      hi: 'रोज़ एक ही समय पर लें और नमक कम खाएं।',
      bn: 'প্রতিদিন নির্দিষ্ট সময়ে খান এবং খাবারে নুন কম রাখুন।',
      en: 'Take at the same time daily and limit excess salt.',
    },
  },
  {
    canonicalName: 'Atorvastatin',
    aliases: [
      'atorvastatin',
      'atorva',
      'tonact',
      'lipitor',
      'cholesterol',
      'এটোরভাস্ট্যাটিন',
      'एटोरवास्टेटिन',
    ],
    defaultStrength: '10 mg',
    validStrengthRangeMg: [5, 80],
    typicalFoodRule: 'after_food',
    purpose: {
      hi: 'कोलेस्ट्रॉल कम करने और दिल की रक्षा के लिए',
      bn: 'কোলেস্টেরল কমাতে এবং হার্টের সুরক্ষায়',
      en: 'Lowers cholesterol and protects against heart risk',
    },
    precautions: {
      hi: 'आमतौर पर रात को लेना बेहतर होता है। मांसपेशियों में ज्यादा दर्द हो तो डॉक्टर को बताएं।',
      bn: 'সাধারণত রাতে খাওয়া ভালো। পেশিতে বেশি ব্যথা হলে ডাক্তারকে জানান।',
      en: 'Usually best taken at night. Report unusual muscle pain to your doctor.',
    },
  },
  {
    canonicalName: 'Levothyroxine',
    aliases: [
      'levothyroxine',
      'thyroxine',
      'thyronorm',
      'eltroxin',
      'thyroid',
      'থাইরক্সিন',
      'থাইরোনর্ম',
      'थायरॉनॉर्म',
      'थायरोनॉर्म',
    ],
    defaultStrength: '50 mcg',
    validStrengthRangeMg: [12.5, 200],
    typicalFoodRule: 'empty_stomach',
    purpose: {
      hi: 'थायरॉइड हार्मोन को संतुलित रखने के लिए',
      bn: 'থাইরয়েড হরমোন ভারসাম্যে রাখার জন্য',
      en: 'Balances thyroid hormone levels and daily energy',
    },
    precautions: {
      hi: 'सुबह खाली पेट सादे पानी से लें और 30 से 45 मिनट बाद ही चाय या नाश्ता करें।',
      bn: 'সকালে খালি পেটে সাধারণ জলে খান এবং ৩০-৪৫ মিনিট পর চা বা জলখাবার খান।',
      en: 'Take first thing in the morning on an empty stomach; wait 30-45 minutes before tea or breakfast.',
    },
  },
  {
    canonicalName: 'Pantoprazole',
    aliases: [
      'pantoprazole',
      'pan',
      'pantocid',
      'pan 40',
      'pan-d',
      'gas',
      'acidity',
      'প্যান্টোপ্রাজল',
      'पैंटोप्राजोल',
    ],
    defaultStrength: '40 mg',
    validStrengthRangeMg: [20, 80],
    typicalFoodRule: 'empty_stomach',
    purpose: {
      hi: 'गैस और पेट की जलन (एसिडिटी) से आराम के लिए',
      bn: 'গ্যাস এবং অ্যাসিডিটি কমানোর জন্য',
      en: 'Reduces stomach acid and prevents acidity or heartburn',
    },
    precautions: {
      hi: 'नाश्ते से 30 मिनट पहले खाली पेट लें।',
      bn: 'সকালের জলখাবারের ৩০ মিনিট আগে খালি পেটে খান।',
      en: 'Take on an empty stomach 30 minutes before breakfast.',
    },
  },
  {
    canonicalName: 'Paracetamol',
    aliases: [
      'paracetamol',
      'dolo',
      'crocin',
      'calpol',
      'pcm',
      'bukhar',
      'fever',
      'প্যারাসিটামল',
      'ডোলো',
      'पैरासिटामोल',
      'डोलो',
    ],
    defaultStrength: '650 mg',
    validStrengthRangeMg: [250, 1000],
    typicalFoodRule: 'after_food',
    purpose: {
      hi: 'बुखार और शरीर दर्द कम करने के लिए',
      bn: 'জ্বর এবং শরীরের ব্যথা কমানোর জন্য',
      en: 'Relieves fever and body aches',
    },
    precautions: {
      hi: 'दिन में 3 बार से ज्यादा या बिना ज़रूरत लगातार न लें।',
      bn: 'দিনে ৩ বারের বেশি বা প্রয়োজন ছাড়া একটানা খাবেন না।',
      en: 'Do not exceed 3 doses in 24 hours unless advised by your doctor.',
    },
  },
  {
    canonicalName: 'Ecosprin',
    aliases: ['ecosprin', 'aspirin', 'disprin', 'ইকোস্প্রিন', 'इकोस्प्रिन'],
    defaultStrength: '75 mg',
    validStrengthRangeMg: [50, 325],
    typicalFoodRule: 'after_food',
    purpose: {
      hi: 'दिल की नसों में खून का थक्का जमने से रोकने के लिए',
      bn: 'হৃৎপিণ্ডের রক্তনালীতে রক্ত জমাট বাঁধা আটকাতে',
      en: 'Keeps blood thin to protect heart arteries',
    },
    precautions: {
      hi: 'हमेशा खाने के बाद लें ताकि पेट में जलन न हो।',
      bn: 'পেটের জ্বালা এড়াতে সবসময় খাবারের পর খান।',
      en: 'Always take after food to protect your stomach lining.',
    },
  },
];

export const SAMPLE_DOCTOR_DICTATIONS = [
  {
    id: 'opd-diabetes-bp',
    label: 'Diabetes + BP (Hinglish OPD)',
    transcript:
      'Metformin 500, subah-shaam khane ke baad, 30 din. Amlodipine 5, raat ko ek, 30 din.',
  },
  {
    id: 'opd-bengali-banglish',
    label: 'Diabetes + BP (Banglish / Bengali)',
    transcript:
      'Metformin 500, sokal-raat khawar por, 30 din. Amlodipine 5, raat e ekta, 30 din.',
  },
  {
    id: 'opd-self-correct',
    label: 'Thyroid + Acidity (With Self-Correction)',
    transcript:
      'Thyronorm 50, raat ko... nahi subah khaali pet ek goli, 30 din. Pan 40, subah khaali pet, 15 din.',
  },
  {
    id: 'opd-fuzzy-warning',
    label: 'Safety Check Demo (Unusual Dose Flag)',
    transcript:
      'Amlodipine 500, subah-shaam khane ke baad, 15 din. Dolo 650, dopahar aur raat ko ek.',
  },
];

export const SAMPLE_PATIENT_UTTERS = {
  taken: ['Kha li', 'Haan le li', 'Kheye niyechi', 'Taken'],
  snooze: ['Baad mein', 'Abhi nahi', 'Pore khabo', 'Later'],
  question: [
    'Ye goli khaali pet leni hai kya?',
    'Amlodipine kis liye hai?',
    'Kitni goli bachi hai?',
    'Can I stop BP medicine if I feel fine?',
  ],
  addMedicine:
    'Meri BP ki dawai din mein 3 baar, subah 9, dopahar 3, raat 9 baje, 15 din',
};
