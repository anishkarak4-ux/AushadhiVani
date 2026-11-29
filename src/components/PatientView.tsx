import { useEffect, useRef, useState } from 'react';
import {
  BellRing,
  Check,
  Clock,
  HelpCircle,
  Mic,
  MicOff,
  Package,
  PlusCircle,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  FOOD_RULE_LABELS,
  LANGUAGE_LABELS,
  PATIENT_VOICE_COPY,
  SLOT_LABELS,
} from '../data/i18nCopy';
import { SAMPLE_PATIENT_UTTERS } from '../data/indianGlossary';
import { parsePatientAddMedicine } from '../engine/rxParser';
import {
  answerPatientQuestion,
  buildPrescriptionReadout,
  classifyDoseReply,
  classifyYesNo,
} from '../engine/voiceIntent';
import {
  listenOnce,
  speakText,
  stopSpeaking,
  type MicSessionController,
  type MicStatus,
} from '../services/speechService';
import type {
  DoseLogEntry,
  LanguageCode,
  PrescriptionItem,
} from '../types/aushadhi';

interface PatientViewProps {
  patientName: string;
  language: LanguageCode;
  onChangeLanguage: (lang: LanguageCode) => Promise<void> | void;
  items: PrescriptionItem[];
  doseLogs: DoseLogEntry[];
  onTriggerDoseReminder: () => Promise<DoseLogEntry | null> | DoseLogEntry | null;
  onLogDose: (
    doseId: string,
    action: 'taken' | 'snoozed' | 'missed',
    via: 'voice' | 'button',
    utterance?: string
  ) => Promise<void> | void;
  onAddSelfMedicine: (item: PrescriptionItem) => Promise<void> | void;
}

type ActiveMicMode = 'reminder' | 'qa' | 'add_med' | 'confirm_add' | null;

export function PatientView({
  patientName,
  language,
  onChangeLanguage,
  items,
  doseLogs,
  onTriggerDoseReminder,
  onLogDose,
  onAddSelfMedicine,
}: PatientViewProps) {
  const [activeReminder, setActiveReminder] = useState<DoseLogEntry | null>(
    () => doseLogs.find((d) => d.dayOffset === 0 && d.status === 'due') ?? null
  );
  const [assistantSpeech, setAssistantSpeech] = useState<string>(
    'Tap "Play Prescription" to hear your medicines in your mother tongue.'
  );
  const [lastHeard, setLastHeard] = useState<string | null>(null);
  const [qaResult, setQaResult] = useState<{
    question: string;
    answer: string;
    answered: boolean;
  } | null>(null);
  const [micMode, setMicMode] = useState<ActiveMicMode>(null);
  const [micStatus, setMicStatus] = useState<MicStatus>('starting');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [pendingSelfMed, setPendingSelfMed] = useState<{
    item: PrescriptionItem;
    readbackPrompt: string;
  } | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  const micControllerRef = useRef<MicSessionController | null>(null);

  useEffect(() => {
    const currentDue = doseLogs.find(
      (d) => d.dayOffset === 0 && d.status === 'due'
    );
    setActiveReminder(currentDue ?? null);
  }, [doseLogs]);

  useEffect(() => {
    return () => {
      micControllerRef.current?.abort();
      stopSpeaking();
    };
  }, []);

  const speakAndShow = (text: string, afterSpeak?: () => void) => {
    setAssistantSpeech(text);
    setIsSpeaking(true);
    speakText(text, language, () => {
      setIsSpeaking(false);
      afterSpeak?.();
    });
  };

  const handlePlayPrescription = () => {
    const readout = buildPrescriptionReadout(items, language);
    speakAndShow(readout);
  };

  const handleSimulateDoseTime = async () => {
    const due = await onTriggerDoseReminder();
    if (!due) return;
    setActiveReminder(due);
    setRetryCount(0);
    const copy = PATIENT_VOICE_COPY[language];
    const slotText = SLOT_LABELS[due.slot][language];
    const foodText = FOOD_RULE_LABELS[due.foodRule][language];
    const prompt = copy.reminderAsk(
      due.drugName,
      due.strength,
      due.dosePerSlot,
      foodText,
      slotText
    );
    speakAndShow(prompt);
  };

  const handleDoseVoiceUtterance = (utterance: string, via: 'voice' | 'button' = 'voice') => {
    if (!activeReminder) return;
    setLastHeard(utterance);
    const copy = PATIENT_VOICE_COPY[language];
    const intent = classifyDoseReply(utterance);

    if (intent === 'taken') {
      onLogDose(activeReminder.id, 'taken', via, utterance);
      const slotWord = SLOT_LABELS[activeReminder.slot][language];
      speakAndShow(copy.takenAck(slotWord));
      setRetryCount(0);
      return;
    }

    if (intent === 'snooze') {
      onLogDose(activeReminder.id, 'snoozed', via, utterance);
      speakAndShow(copy.snoozeAck);
      setRetryCount(0);
      return;
    }

    if (retryCount < 1) {
      setRetryCount((c) => c + 1);
      speakAndShow(copy.unclearPrompt);
    } else {
      setAssistantSpeech(
        'Could not understand voice reply — please tap one of the big green/amber buttons below.'
      );
    }
  };

  const handlePatientQuestion = (question: string) => {
    setLastHeard(question);
    const ans = answerPatientQuestion(question, items, language);
    setQaResult({
      question,
      answer: ans.displayText,
      answered: ans.answered,
    });
    speakAndShow(ans.spokenText);
  };

  const handlePatientAddUtterance = (utterance: string) => {
    setLastHeard(utterance);
    const parsed = parsePatientAddMedicine(utterance, language);
    setPendingSelfMed(parsed);
    speakAndShow(parsed.readbackPrompt);
  };

  const handleConfirmPendingSelfMed = (utterance: string) => {
    if (!pendingSelfMed) return;
    setLastHeard(utterance);
    const copy = PATIENT_VOICE_COPY[language];
    const decision = classifyYesNo(utterance);
    if (decision === 'yes') {
      onAddSelfMedicine(pendingSelfMed.item);
      speakAndShow(copy.addMedSavedAck(pendingSelfMed.item.drugName));
      setPendingSelfMed(null);
    } else if (decision === 'no') {
      speakAndShow(copy.addMedCancelledAck);
      setPendingSelfMed(null);
    } else {
      speakAndShow(pendingSelfMed.readbackPrompt);
    }
  };

  const startMicFor = (mode: ActiveMicMode) => {
    if (micMode === mode) {
      micControllerRef.current?.stopAndSubmit();
      micControllerRef.current = null;
      setMicMode(null);
      return;
    }

    micControllerRef.current?.abort();
    stopSpeaking();
    setMicStatus('starting');
    setMicMode(mode);
    micControllerRef.current = listenOnce({
      language,
      postSpeechSilenceMs: mode === 'qa' || mode === 'add_med' ? 3500 : 2500,
      onStatus: (status) => setMicStatus(status),
      onInterim: (live) => setLastHeard(live),
      onResult: (finalText) => {
        micControllerRef.current = null;
        setMicMode(null);
        if (mode === 'reminder') handleDoseVoiceUtterance(finalText, 'voice');
        else if (mode === 'qa') handlePatientQuestion(finalText);
        else if (mode === 'add_med') handlePatientAddUtterance(finalText);
        else if (mode === 'confirm_add') handleConfirmPendingSelfMed(finalText);
      },
      onError: (errMsg) => {
        micControllerRef.current = null;
        setMicMode(null);
        setAssistantSpeech(errMsg);
      },
    });
  };

  const todayLogs = doseLogs.filter((d) => d.dayOffset === 0);

  return (
    <div className="space-y-6">
      {/* Patient Accessibility Bar */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-indigo-200 bg-gradient-to-r from-indigo-900 to-slate-900 p-5 text-white shadow-md">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-200">
            Patient Voice Companion · Zero Typing Required
          </p>
          <h2 className="mt-1 text-2xl font-extrabold">
            Namaste, {patientName}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl bg-white/10 p-1">
            {(['hi', 'bn', 'en'] as LanguageCode[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => onChangeLanguage(code)}
                className={`rounded-lg px-3 py-1.5 text-sm font-bold transition ${
                  language === code
                    ? 'bg-white text-indigo-950 shadow-sm'
                    : 'text-indigo-100 hover:bg-white/10'
                }`}
              >
                {LANGUAGE_LABELS[code].native}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={isSpeaking ? () => { stopSpeaking(); setIsSpeaking(false); } : handlePlayPrescription}
            className="flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-base font-extrabold text-slate-950 shadow-lg hover:bg-emerald-400"
          >
            {isSpeaking ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
            {isSpeaking ? 'Stop Audio' : 'Play Prescription'}
          </button>

          <button
            type="button"
            onClick={() => void handleSimulateDoseTime()}
            className="flex items-center gap-2 rounded-xl border border-amber-300/60 bg-amber-400/20 px-4 py-3 text-sm font-bold text-amber-100 hover:bg-amber-400/30"
          >
            <BellRing className="h-4 w-4" />
            Simulate Dose Time
          </button>
        </div>
      </section>

      {/* Spoken Output Caption Box */}
      <section className="rounded-2xl border-2 border-indigo-100 bg-white p-5 shadow-sm">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-indigo-700">
            <Volume2 className="h-5 w-5" />
          </div>
          <div className="flex-1">
            <p className="text-xs font-bold uppercase tracking-wide text-indigo-700">
              AushadhiVani Speaks ({LANGUAGE_LABELS[language].native})
            </p>
            <p className="mt-1 text-lg font-semibold leading-relaxed text-slate-900">
              {assistantSpeech}
            </p>
            {lastHeard && (
              <p className="mt-2 inline-block rounded-lg bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
                Heard from patient: &ldquo;{lastHeard}&rdquo;
              </p>
            )}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Active Spoken Reminder + Voice Check-In */}
        <div className="space-y-6 lg:col-span-6">
          <section className="rounded-2xl border-2 border-emerald-200 bg-white p-5 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-slate-900">
                Dose Check-In Reminder
              </h3>
              {!activeReminder && (
                <button
                  type="button"
                  onClick={() => void handleSimulateDoseTime()}
                  className="text-xs font-bold text-indigo-700 underline"
                >
                  Trigger Due Dose
                </button>
              )}
            </div>

            {activeReminder ? (
              <div className="space-y-4">
                <div className="rounded-xl bg-emerald-50 p-4 border border-emerald-200">
                  <div className="flex items-center justify-between">
                    <span className="text-xl font-extrabold text-slate-900">
                      {activeReminder.drugName} {activeReminder.strength}
                    </span>
                    <span className="rounded-full bg-emerald-700 px-3 py-1 text-xs font-bold text-white">
                      DUE NOW · {activeReminder.scheduledTimeLabel}
                    </span>
                  </div>
                  <p className="mt-1 text-base font-semibold text-emerald-900">
                    {activeReminder.dosePerSlot} ·{' '}
                    {FOOD_RULE_LABELS[activeReminder.foodRule][language]}
                  </p>
                </div>

                {/* Big Voice Answer Button */}
                <div className="flex flex-col items-center gap-3 rounded-xl bg-slate-50 p-4 border border-slate-200">
                  <button
                    type="button"
                    onClick={() => startMicFor('reminder')}
                    className={`flex w-full items-center justify-center gap-3 rounded-xl py-4 text-lg font-extrabold text-white shadow transition ${
                      micMode === 'reminder'
                        ? 'bg-rose-600 hover:bg-rose-700'
                        : 'bg-indigo-700 hover:bg-indigo-800'
                    }`}
                  >
                    {micMode === 'reminder' ? (
                      <>
                        <MicOff className="h-6 w-6" />{' '}
                        {micStatus === 'hearing_speech'
                          ? 'Hearing speech... Tap to Submit'
                          : micStatus === 'listening'
                            ? 'Mic Live — Speak now (Tap to Stop)'
                            : 'Starting Mic...'}
                      </>
                    ) : (
                      <>
                        <Mic className="h-6 w-6" /> Speak Reply (&ldquo;Kha li&rdquo; / &ldquo;Baad mein&rdquo;)
                      </>
                    )}
                  </button>

                  {/* Quick Simulated Utterances for Mic-free Demo */}
                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    <span className="text-[11px] font-semibold text-slate-500">
                      Simulate speech:
                    </span>
                    {[...SAMPLE_PATIENT_UTTERS.taken.slice(0, 3), ...SAMPLE_PATIENT_UTTERS.snooze.slice(0, 2)].map(
                      (phrase) => (
                        <button
                          key={phrase}
                          type="button"
                          onClick={() => handleDoseVoiceUtterance(phrase, 'voice')}
                          className="rounded-full border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-indigo-50"
                        >
                          &ldquo;{phrase}&rdquo;
                        </button>
                      )
                    )}
                  </div>

                  {/* Tactile Accessibility Fallback */}
                  <div className="grid w-full grid-cols-2 gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => handleDoseVoiceUtterance('Kha li', 'button')}
                      className="flex items-center justify-center gap-2 rounded-xl bg-emerald-700 py-3.5 text-base font-extrabold text-white hover:bg-emerald-800"
                    >
                      <Check className="h-5 w-5" />
                      Kha Li / Taken
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDoseVoiceUtterance('Baad mein', 'button')}
                      className="flex items-center justify-center gap-2 rounded-xl bg-amber-600 py-3.5 text-base font-extrabold text-white hover:bg-amber-700"
                    >
                      <Clock className="h-5 w-5" />
                      Baad Mein / Later
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-xl bg-slate-50 p-6 text-center">
                <p className="text-base font-semibold text-slate-700">
                  No dose waiting right now.
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Click &ldquo;Simulate Dose Time&rdquo; above to hear the spoken dose reminder and test voice logging.
                </p>
              </div>
            )}
          </section>

          {/* Grounded Q&A + Voice-Add Medicine */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-5">
            <div>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
                  <HelpCircle className="h-5 w-5 text-indigo-600" />
                  Ask About My Medicines (Prescription-Grounded)
                </h3>
                <button
                  type="button"
                  onClick={() => startMicFor('qa')}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold text-white ${
                    micMode === 'qa' ? 'bg-rose-600' : 'bg-indigo-700 hover:bg-indigo-800'
                  }`}
                >
                  <Mic className="h-3.5 w-3.5" />
                  {micMode === 'qa' ? 'Tap to Stop' : 'Ask by Voice'}
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {SAMPLE_PATIENT_UTTERS.question.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => handlePatientQuestion(q)}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-left text-xs font-medium text-slate-700 hover:border-indigo-300 hover:bg-indigo-50"
                  >
                    &ldquo;{q}&rdquo;
                  </button>
                ))}
              </div>
              {micMode === 'qa' && (
                <div className="mt-3 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-900">
                  {micStatus === 'hearing_speech'
                    ? `Hearing: "${lastHeard ?? '...'}" (tap "Tap to Stop" when done)`
                    : 'Mic live — ask your medicine question in Hindi, Bengali, or English...'}
                </div>
              )}
              {qaResult && (
                <div
                  className={`mt-3 rounded-xl border p-3 text-xs ${
                    qaResult.answered
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
                      : 'border-amber-200 bg-amber-50 text-amber-950'
                  }`}
                >
                  <p className="font-bold">You asked: &ldquo;{qaResult.question}&rdquo;</p>
                  <p className="mt-1 leading-relaxed">{qaResult.answer}</p>
                </div>
              )}
            </div>

            <div className="border-t border-slate-100 pt-4">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
                  <PlusCircle className="h-5 w-5 text-teal-700" />
                  Add Existing Medicine by Voice
                </h3>
                <button
                  type="button"
                  onClick={() => startMicFor('add_med')}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold text-white ${
                    micMode === 'add_med' ? 'bg-rose-600' : 'bg-teal-700 hover:bg-teal-800'
                  }`}
                >
                  <Mic className="h-3.5 w-3.5" />
                  {micMode === 'add_med' ? 'Tap to Stop' : 'Speak Schedule'}
                </button>
              </div>
              <button
                type="button"
                onClick={() => handlePatientAddUtterance(SAMPLE_PATIENT_UTTERS.addMedicine)}
                className="w-full rounded-lg border border-dashed border-teal-300 bg-teal-50/50 px-3 py-2 text-left text-xs font-medium text-teal-900 hover:bg-teal-50"
              >
                Sample voice: &ldquo;{SAMPLE_PATIENT_UTTERS.addMedicine}&rdquo;
              </button>

              {pendingSelfMed && (
                <div className="mt-3 rounded-xl border border-amber-300 bg-amber-50 p-3">
                  <p className="text-xs font-bold text-amber-950">
                    Read-Back Confirmation Required:
                  </p>
                  <p className="mt-1 text-xs text-amber-900">
                    {pendingSelfMed.readbackPrompt}
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => startMicFor('confirm_add')}
                      className="rounded-lg bg-indigo-700 px-3 py-1.5 text-xs font-bold text-white"
                    >
                      {micMode === 'confirm_add' ? 'Tap to Stop' : 'Say "Haan"'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleConfirmPendingSelfMed('Haan')}
                      className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white"
                    >
                      Confirm & Save
                    </button>
                    <button
                      type="button"
                      onClick={() => handleConfirmPendingSelfMed('Nahi')}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Right: Today's Visual Schedule & Pill Stock */}
        <div className="space-y-6 lg:col-span-6">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="mb-4 text-lg font-extrabold text-slate-900">
              Today&rsquo;s Schedule (Auto-Built)
            </h3>
            <div className="space-y-3">
              {todayLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
                >
                  <div>
                    <p className="text-base font-bold text-slate-900">
                      {log.drugName} {log.strength}
                    </p>
                    <p className="text-xs font-semibold text-slate-600">
                      {SLOT_LABELS[log.slot][language]} · {FOOD_RULE_LABELS[log.foodRule][language]}
                    </p>
                  </div>

                  <span
                    className={`rounded-full px-3 py-1 text-xs font-extrabold uppercase ${
                      log.status === 'taken'
                        ? 'bg-emerald-100 text-emerald-800'
                        : log.status === 'due'
                          ? 'bg-indigo-100 text-indigo-800'
                          : log.status === 'snoozed'
                            ? 'bg-amber-100 text-amber-800'
                            : log.status === 'missed'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {log.status}
                  </span>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="mb-3 flex items-center gap-2 text-base font-bold text-slate-900">
              <Package className="h-5 w-5 text-teal-700" />
              Active Medicines & Remaining Pill Stock
            </h3>
            <div className="space-y-3">
              {items.map((item) => {
                const dailyNeed = Math.max(1, item.slots.length * item.tabletsPerSlot);
                const daysLeft = Math.floor(item.remainingPills / dailyNeed);
                const lowStock = daysLeft <= 3;

                return (
                  <div
                    key={item.id}
                    className={`rounded-xl border p-3.5 ${
                      lowStock
                        ? 'border-amber-300 bg-amber-50/60'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-base font-bold text-slate-900">
                          {item.drugName} {item.strength}
                        </p>
                        <p className="text-xs text-slate-600">
                          {item.purpose[language]}
                        </p>
                      </div>
                      <span
                        className={`rounded-lg px-2.5 py-1 text-xs font-extrabold ${
                          lowStock
                            ? 'bg-amber-200 text-amber-950'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {item.remainingPills} pills left (~{daysLeft}d)
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
