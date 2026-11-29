import { describe, expect, it } from 'vitest';
import {
  computeAdherenceSummary,
  createSeedData,
  generateCaregiverAlerts,
} from '../adherenceEngine';
import {
  parseDoctorDictation,
  parsePatientAddMedicine,
  parsePrescriptionWithOptionalKey,
} from '../rxParser';
import {
  answerPatientQuestion,
  buildPrescriptionReadout,
  classifyDoseReply,
  classifyYesNo,
} from '../voiceIntent';

describe('rxParser', () => {
  it('parses standard code-mixed OPD Hinglish dictation accurately', () => {
    const result = parseDoctorDictation(
      'Metformin 500, subah-shaam khane ke baad, 30 din. Amlodipine 5, raat ko ek, 30 din.'
    );
    expect(result.items).toHaveLength(2);
    expect(result.hasLowConfidence).toBe(false);

    const [metformin, amlodipine] = result.items;
    expect(metformin.drugName).toBe('Metformin');
    expect(metformin.strength).toBe('500 mg');
    expect(metformin.slots).toEqual(['morning', 'night']);
    expect(metformin.foodRule).toBe('after_food');
    expect(metformin.durationDays).toBe(30);
    expect(metformin.remainingPills).toBe(60);

    expect(amlodipine.drugName).toBe('Amlodipine');
    expect(amlodipine.strength).toBe('5 mg');
    expect(amlodipine.slots).toEqual(['night']);
    expect(amlodipine.durationDays).toBe(30);
    expect(amlodipine.remainingPills).toBe(30);
  });

  it('parses Bengali and Banglish code-mixed OPD dictations including Bengali digits', () => {
    const banglish = parseDoctorDictation(
      'Metformin 500, sokal-raat khawar por, 30 din. Amlodipine 5, raat e ekta, 30 din.'
    );
    expect(banglish.items).toHaveLength(2);
    expect(banglish.items[0].slots).toEqual(['morning', 'night']);
    expect(banglish.items[0].foodRule).toBe('after_food');
    expect(banglish.items[1].slots).toEqual(['night']);

    const bengaliScript = parseDoctorDictation(
      'মেটফরমিন ৫০০, সকাল রাত খাওয়ার পর, ৩০ দিন। অ্যামলোডিপিন ৫, রাতে একটা, ৩০ দিন।'
    );
    expect(bengaliScript.items).toHaveLength(2);
    expect(bengaliScript.items[0].drugName).toBe('Metformin');
    expect(bengaliScript.items[0].strength).toBe('500 mg');
    expect(bengaliScript.items[0].slots).toEqual(['morning', 'night']);
    expect(bengaliScript.items[0].durationDays).toBe(30);
    expect(bengaliScript.items[1].drugName).toBe('Amlodipine');
    expect(bengaliScript.items[1].strength).toBe('5 mg');
    expect(bengaliScript.items[1].slots).toEqual(['night']);

    const hindiDigits = parseDoctorDictation('मेटफॉर्मिन ५००, सुबह शाम खाने के बाद, ३० दिन।');
    expect(hindiDigits.items[0].drugName).toBe('Metformin');
    expect(hindiDigits.items[0].strength).toBe('500 mg');
    expect(hindiDigits.items[0].durationDays).toBe(30);
  });

  it('resolves mid-sentence doctor self-corrections cleanly', () => {
    const result = parseDoctorDictation(
      'Thyronorm 50, raat ko... nahi subah khaali pet ek goli, 30 din.'
    );
    expect(result.items).toHaveLength(1);
    const [thyroid] = result.items;
    expect(thyroid.drugName).toBe('Levothyroxine');
    expect(thyroid.slots).toEqual(['morning']);
    expect(thyroid.foodRule).toBe('empty_stomach');
  });

  it('flags unusually high strength without splitting "dopahar aur raat" into a fake medicine', () => {
    const result = parseDoctorDictation(
      'Amlodipine 500, subah-shaam khane ke baad, 15 din. Dolo 650, dopahar aur raat ko ek.'
    );
    expect(result.items).toHaveLength(2);
    expect(result.hasLowConfidence).toBe(true);
    expect(result.items[0].confidence).toBe('low');
    expect(result.items[0].confidenceReason).toContain('Unusual strength');
    expect(result.items[1].drugName).toBe('Paracetamol');
    expect(result.items[1].slots).toEqual(['afternoon', 'night']);
  });

  it('runs cleanly when optional AI secret key is not set', async () => {
    const res = await parsePrescriptionWithOptionalKey('Dolo 650, dopahar aur raat ko ek, 5 din.');
    expect(res.statusMessage).toContain('not set');
    expect(res.parseResult.parseMode).toBe('local_zero_key');
    expect(res.parseResult.items[0].drugName).toBe('Paracetamol');
  });

  it('parses patient self-added medicine with custom hours and generates readback', () => {
    const { item, readbackPrompt } = parsePatientAddMedicine(
      'Meri BP ki dawai din mein 3 baar, subah 9, dopahar 3, raat 9 baje, 15 din',
      'hi'
    );
    expect(item.source).toBe('patient_self_added');
    expect(item.drugName).toBe('BP Medicine (Self-Added)');
    expect(item.slots).toEqual(['morning', 'afternoon', 'night']);
    expect(item.customTimes?.afternoon).toBe('3:00 PM');
    expect(readbackPrompt).toContain('हाँ');
  });
});

describe('voiceIntent & grounded Q&A', () => {
  it('classifies Hindi, Bengali, and English dose replies while rejecting noise', () => {
    expect(classifyDoseReply('Kha li')).toBe('taken');
    expect(classifyDoseReply('kheye niyechi')).toBe('taken');
    expect(classifyDoseReply('Baad mein')).toBe('snooze');
    expect(classifyDoseReply('pore khabo')).toBe('snooze');
    expect(classifyDoseReply('a')).toBe('unclear');
    expect(classifyYesNo('Haan save kar do')).toBe('yes');
    expect(classifyYesNo('Nahi mat karo')).toBe('no');
  });

  it('answers food timing, Devanagari Hindi, Bengali, and general Rx questions while refusing unsafe or unprescribed queries', () => {
    const seed = createSeedData();
    const foodAns = answerPatientQuestion('Ye goli khaali pet leni hai kya?', seed.items, 'hi');
    expect(foodAns.answered).toBe(true);
    expect(foodAns.spokenText).toContain('खाने के बाद');

    // Real Google STT Devanagari outputs
    const devanagariFood = answerPatientQuestion('यह गोली खाली पेट लेनी है क्या', seed.items, 'hi');
    expect(devanagariFood.answered).toBe(true);
    expect(devanagariFood.spokenText).toContain('खाने के बाद');

    const devanagariPurpose = answerPatientQuestion('एमलोडिपिन किस लिए है', seed.items, 'hi');
    expect(devanagariPurpose.answered).toBe(true);
    expect(devanagariPurpose.matchedDrugs).toEqual(['Amlodipine']);

    const devanagariStock = answerPatientQuestion('मेटफॉर्मिन की कितनी गोली बची है', seed.items, 'hi');
    expect(devanagariStock.answered).toBe(true);
    expect(devanagariStock.matchedDrugs).toEqual(['Metformin']);

    const devanagariGeneral = answerPatientQuestion('मेरी दवाई के बारे में बताओ', seed.items, 'hi');
    expect(devanagariGeneral.answered).toBe(true);
    expect(devanagariGeneral.matchedDrugs).toEqual(['Metformin', 'Amlodipine']);

    const bengaliFood = answerPatientQuestion('এই ওষুধ খালি পেটে খাব কি', seed.items, 'bn');
    expect(bengaliFood.answered).toBe(true);

    const bengaliPurpose = answerPatientQuestion('অ্যামলোডিপিন কিসের ওষুধ', seed.items, 'bn');
    expect(bengaliPurpose.answered).toBe(true);
    expect(bengaliPurpose.matchedDrugs).toEqual(['Amlodipine']);

    const bengaliStock = answerPatientQuestion('কটা বড়ি বাকি আছে', seed.items, 'bn');
    expect(bengaliStock.answered).toBe(true);

    // Must refuse stopping/modifying doses AND must refuse unprescribed drugs
    const unsafeAns = answerPatientQuestion(
      'Can I stop BP medicine if I feel fine?',
      seed.items,
      'en'
    );
    expect(unsafeAns.answered).toBe(false);
    expect(unsafeAns.spokenText).toContain('not in your confirmed prescription');

    const unprescribedAns = answerPatientQuestion('Can I take Dolo 650?', seed.items, 'en');
    expect(unprescribedAns.answered).toBe(false);
  });

  it('builds localized spoken readout in Hindi, Bengali, and English', () => {
    const seed = createSeedData();
    expect(buildPrescriptionReadout(seed.items, 'hi')).toContain('Metformin');
    expect(buildPrescriptionReadout(seed.items, 'bn')).toContain('ওষুধ');
    expect(buildPrescriptionReadout(seed.items, 'en')).toContain('Medicine 1');
  });
});

describe('adherenceEngine', () => {
  it('computes adherence summary and triggers caregiver alerts on consecutive misses and low stock', () => {
    const seed = createSeedData();
    const modifiedLogs = seed.doseLogs.map((log) =>
      log.dayOffset === 0 && log.status === 'due'
        ? { ...log, status: 'missed' as const }
        : log
    );
    const summary = computeAdherenceSummary(seed.items, modifiedLogs);
    expect(summary.consecutiveMisses).toBeGreaterThanOrEqual(2);
    expect(summary.lowStockItems.map((i) => i.drugName)).toContain('Amlodipine');

    const alerts = generateCaregiverAlerts(seed.patientName, summary, modifiedLogs);
    expect(alerts.some((a) => a.severity === 'critical')).toBe(true);
    expect(alerts.some((a) => a.title.includes('Low Stock'))).toBe(true);
  });
});
