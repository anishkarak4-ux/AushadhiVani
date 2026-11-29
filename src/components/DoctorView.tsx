import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Stethoscope,
} from 'lucide-react';
import { FOOD_RULE_LABELS, LANGUAGE_LABELS, SLOT_LABELS } from '../data/i18nCopy';
import { SAMPLE_DOCTOR_DICTATIONS } from '../data/indianGlossary';
import { parseDoctorDictation, parsePrescriptionWithOptionalKey } from '../engine/rxParser';
import {
  isSpeechRecognitionSupported,
  listenOnce,
  type MicSessionController,
  type MicStatus,
} from '../services/speechService';
import type {
  AdherenceSummary,
  FoodRule,
  LanguageCode,
  PrescriptionItem,
} from '../types/aushadhi';

interface DoctorViewProps {
  patientName: string;
  patientAge: number;
  patientLanguage: LanguageCode;
  optionalApiKey: string;
  adherenceSummary: AdherenceSummary;
  onConfirmAndSend: (items: PrescriptionItem[]) => Promise<void> | void;
}

export function DoctorView({
  patientName,
  patientAge,
  patientLanguage,
  optionalApiKey,
  adherenceSummary,
  onConfirmAndSend,
}: DoctorViewProps) {
  const [transcript, setTranscript] = useState(SAMPLE_DOCTOR_DICTATIONS[0].transcript);
  const [draftItems, setDraftItems] = useState<PrescriptionItem[]>(
    () => parseDoctorDictation(SAMPLE_DOCTOR_DICTATIONS[0].transcript).items
  );
  const [parseStatus, setParseStatus] = useState<string>(
    'Zero-key Indian OPD voice parser ready (no API key needed).'
  );
  const [isListening, setIsListening] = useState(false);
  const [micStatus, setMicStatus] = useState<MicStatus>('starting');
  const [dictationLang, setDictationLang] = useState<LanguageCode>('en');
  const [micError, setMicError] = useState<string | null>(null);
  const [verifiedLowIds, setVerifiedLowIds] = useState<Record<string, boolean>>({});
  const [sentConfirmation, setSentConfirmation] = useState(false);
  const micControllerRef = useRef<MicSessionController | null>(null);

  useEffect(() => {
    return () => micControllerRef.current?.abort();
  }, []);

  const runParse = async (textToParse: string) => {
    setSentConfirmation(false);
    setVerifiedLowIds({});
    const { parseResult, statusMessage } = await parsePrescriptionWithOptionalKey(
      textToParse,
      optionalApiKey
    );
    setDraftItems(parseResult.items);
    setParseStatus(statusMessage);
  };

  const handleToggleDictation = () => {
    if (isListening) {
      micControllerRef.current?.stopAndSubmit();
      micControllerRef.current = null;
      setIsListening(false);
      return;
    }

    setMicError(null);
    setMicStatus('starting');
    setIsListening(true);
    micControllerRef.current = listenOnce({
      language: dictationLang,
      postSpeechSilenceMs: null, // Manual stop only — never cuts off mid-prescription
      onStatus: (status) => setMicStatus(status),
      onInterim: (liveText) => {
        setTranscript(liveText);
      },
      onResult: (finalText) => {
        micControllerRef.current = null;
        setIsListening(false);
        setTranscript(finalText);
        void runParse(finalText);
      },
      onError: (msg) => {
        micControllerRef.current = null;
        setIsListening(false);
        setMicError(msg);
      },
    });
  };

  const handleLoadSample = (sampleTranscript: string) => {
    setMicError(null);
    setTranscript(sampleTranscript);
    void runParse(sampleTranscript);
  };

  const updateItemField = (
    id: string,
    patch: Partial<PrescriptionItem>
  ) => {
    setDraftItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const updated = { ...item, ...patch };
        const total = Math.ceil(
          updated.slots.length * updated.tabletsPerSlot * updated.durationDays
        );
        return { ...updated, remainingPills: total };
      })
    );
  };

  const hasUnverifiedLowConfidence = draftItems.some(
    (item) => item.confidence === 'low' && !verifiedLowIds[item.id]
  );

  const handleConfirmSend = async () => {
    if (draftItems.length === 0 || hasUnverifiedLowConfidence) return;
    await onConfirmAndSend(draftItems);
    setSentConfirmation(true);
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left Column: Dictation + Follow-up Adherence */}
      <div className="space-y-6 lg:col-span-5">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                <Stethoscope className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  15-Second OPD Voice Rx
                </h2>
                <p className="text-xs text-slate-500">
                  Patient: {patientName} ({patientAge} yrs) · Speaks Hinglish / Hindi / Bengali
                </p>
              </div>
            </div>
            <span className="rounded-full bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800">
              {optionalApiKey.trim() ? 'Optional AI Key Set' : 'Zero-Key Mode'}
            </span>
          </div>

          <div className="mb-4 flex flex-col items-center rounded-xl border border-dashed border-teal-200 bg-teal-50/40 p-4 text-center">
            <div className="relative mb-3">
              {isListening && (
                <span className="mic-pulse-ring absolute inset-0 rounded-full bg-teal-500/40" />
              )}
              <button
                type="button"
                onClick={handleToggleDictation}
                className={`relative flex h-16 w-16 items-center justify-center rounded-full font-semibold text-white shadow-md transition ${
                  isListening
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-teal-700 hover:bg-teal-800'
                }`}
              >
                {isListening ? <MicOff className="h-7 w-7" /> : <Mic className="h-7 w-7" />}
              </button>
            </div>
            <p className="text-sm font-semibold text-slate-800">
              {isListening
                ? micStatus === 'hearing_speech'
                  ? 'Hearing speech... tap red button when done to parse'
                  : micStatus === 'listening'
                    ? 'Mic is live — speak now (stays open until you tap Stop)'
                    : 'Starting microphone...'
                : 'Tap Mic to Dictate Prescription'}
            </p>
            <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5 text-xs">
              <span className="text-slate-500">Dictation accent:</span>
              <button
                type="button"
                disabled={isListening}
                onClick={() => setDictationLang('en')}
                className={`rounded-md px-2 py-0.5 font-semibold ${
                  dictationLang === 'en'
                    ? 'bg-teal-700 text-white'
                    : 'bg-white text-slate-600 border border-slate-200'
                }`}
              >
                EN-IN (Hinglish)
              </button>
              <button
                type="button"
                disabled={isListening}
                onClick={() => setDictationLang('hi')}
                className={`rounded-md px-2 py-0.5 font-semibold ${
                  dictationLang === 'hi'
                    ? 'bg-teal-700 text-white'
                    : 'bg-white text-slate-600 border border-slate-200'
                }`}
              >
                HI-IN (Hindi)
              </button>
              <button
                type="button"
                disabled={isListening}
                onClick={() => setDictationLang('bn')}
                className={`rounded-md px-2 py-0.5 font-semibold ${
                  dictationLang === 'bn'
                    ? 'bg-teal-700 text-white'
                    : 'bg-white text-slate-600 border border-slate-200'
                }`}
              >
                BN-IN (Bengali)
              </button>
            </div>
            <p className="mt-1.5 text-xs text-slate-500">
              {isSpeechRecognitionSupported()
                ? 'Stays open until you tap Stop (or use Wispr Flow directly inside the box below).'
                : 'Browser mic unsupported here — click a realistic sample below or paste/dictate with Wispr Flow.'}
            </p>
          </div>

          {micError && (
            <div className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              {micError}
            </div>
          )}

          <div className="mb-3">
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="doctor-transcript"
                className="text-xs font-semibold uppercase tracking-wide text-slate-500"
              >
                Live Dictation Transcript (Editable / Wispr Flow Ready)
              </label>
              {isListening && (
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                  ● REC LIVE
                </span>
              )}
            </div>
            <textarea
              id="doctor-transcript"
              rows={3}
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 text-sm text-slate-800 focus:border-teal-600 focus:bg-white focus:outline-none"
              placeholder='Speak e.g. "Metformin 500, subah-shaam khane ke baad, 30 din..."'
            />
            <div className="mt-2 flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs text-slate-500">
                <Sparkles className="h-3.5 w-3.5 text-teal-600" />
                {parseStatus}
              </span>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setTranscript('');
                    setDraftItems([]);
                    setSentConfirmation(false);
                    setParseStatus('Transcript cleared — dictate or enter a prescription.');
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Clear
                </button>
                <button
                  type="button"
                  onClick={() => void runParse(transcript)}
                  className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  Parse Rx
                </button>
              </div>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-3">
            <p className="mb-2 text-xs font-semibold text-slate-500">
              Quick Demo Samples (1-Click):
            </p>
            <div className="flex flex-wrap gap-1.5">
              {SAMPLE_DOCTOR_DICTATIONS.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => handleLoadSample(sample.transcript)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800"
                >
                  {sample.label}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Doctor Follow-Up Adherence Card */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ClipboardCheck className="h-5 w-5 text-indigo-600" />
              <h3 className="text-sm font-bold text-slate-900">
                Follow-Up Adherence Card (From Home Logs)
              </h3>
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                adherenceSummary.adherencePercent >= 75
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-amber-100 text-amber-800'
              }`}
            >
              {adherenceSummary.adherencePercent}% Adherence
            </span>
          </div>
          <p className="text-sm text-slate-700">
            Took <span className="font-semibold">{adherenceSummary.takenCount}</span> of{' '}
            <span className="font-semibold">{adherenceSummary.totalScheduled}</span> tracked doses.
            {adherenceSummary.weakestSlot
              ? ` Most misses occur in the ${adherenceSummary.weakestSlot} slot.`
              : ' All scheduled slots on track.'}
          </p>
          {adherenceSummary.lowStockItems.length > 0 && (
            <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
              Low Stock Warning:{' '}
              {adherenceSummary.lowStockItems
                .map((i) => `${i.drugName} (${i.remainingPills} left)`)
                .join(', ')}
            </div>
          )}
        </section>
      </div>

      {/* Right Column: Structured Review & Doctor Confirmation Gate */}
      <div className="lg:col-span-7">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Structured Prescription Review
              </h2>
              <p className="text-xs text-slate-500">
                Patient gets plain-language audio in{' '}
                <span className="font-semibold text-slate-700">
                  {LANGUAGE_LABELS[patientLanguage].name} ({LANGUAGE_LABELS[patientLanguage].native})
                </span>{' '}
                only after you confirm.
              </p>
            </div>
            <div className="flex items-center gap-2">
              {sentConfirmation && (
                <a
                  href="/"
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                >
                  Open Patient Tab ↗
                </a>
              )}
              <button
                type="button"
                disabled={draftItems.length === 0 || hasUnverifiedLowConfidence}
                onClick={() => void handleConfirmSend()}
                className="flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                <Send className="h-4 w-4" />
                Confirm & Send to Patient
              </button>
            </div>
          </div>

          {hasUnverifiedLowConfidence && (
            <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div>
                <p className="font-bold">Safety Check Required Before Sending</p>
                <p>
                  One or more items were flagged with unusual dosage or unrecognized medicine name.
                  Edit the strength/name or click &ldquo;Mark Verified&rdquo; on the amber card(s) below.
                </p>
              </div>
            </div>
          )}

          {sentConfirmation && (
            <div className="mb-4 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-900">
              <span className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Confirmed! Live-synced {LANGUAGE_LABELS[patientLanguage].name} schedule to {patientName}.
              </span>
              <a
                href="/"
                target="_blank"
                rel="noreferrer"
                className="underline hover:text-emerald-700"
              >
                Open Patient Tab ↗
              </a>
            </div>
          )}

          {draftItems.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
              No medicines parsed yet. Dictate or choose a sample transcript on the left.
            </div>
          ) : (
            <div className="space-y-4">
              {draftItems.map((item) => {
                const isLow = item.confidence === 'low' && !verifiedLowIds[item.id];
                return (
                  <div
                    key={item.id}
                    className={`rounded-xl border p-4 transition ${
                      isLow
                        ? 'border-amber-400 bg-amber-50/50 ring-1 ring-amber-300'
                        : 'border-slate-200 bg-slate-50/50'
                    }`}
                  >
                    <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={item.drugName}
                          onChange={(e) =>
                            updateItemField(item.id, { drugName: e.target.value })
                          }
                          aria-label="Drug Name"
                          className="w-40 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-sm font-bold text-slate-900"
                        />
                        <input
                          type="text"
                          value={item.strength}
                          onChange={(e) =>
                            updateItemField(item.id, { strength: e.target.value })
                          }
                          aria-label="Strength"
                          className="w-24 rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-mono text-xs font-semibold text-slate-800"
                        />
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            isLow
                              ? 'bg-amber-200 text-amber-900'
                              : item.confidence === 'medium'
                                ? 'bg-sky-100 text-sky-800'
                                : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {isLow ? 'Low Confidence — Review' : `${item.confidence} confidence`}
                        </span>
                      </div>

                      {isLow && (
                        <button
                          type="button"
                          onClick={() =>
                            setVerifiedLowIds((prev) => ({ ...prev, [item.id]: true }))
                          }
                          className="rounded-lg bg-amber-600 px-3 py-1 text-xs font-semibold text-white hover:bg-amber-700"
                        >
                          Mark Verified
                        </button>
                      )}
                    </div>

                    {item.confidenceReason && (
                      <p className="mb-2.5 text-xs font-medium text-amber-800">
                        Note: {item.confidenceReason}
                      </p>
                    )}

                    <div className="grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-3">
                      <div className="rounded-lg bg-white p-2.5 border border-slate-200">
                        <span className="block text-[11px] font-semibold text-slate-400">
                          TIMING SLOTS
                        </span>
                        <span className="font-semibold text-slate-800">
                          {item.slots.map((s) => SLOT_LABELS[s].en).join(', ')}
                        </span>
                      </div>

                      <div className="rounded-lg bg-white p-2.5 border border-slate-200">
                        <label className="block text-[11px] font-semibold text-slate-400">
                          FOOD RULE
                        </label>
                        <select
                          value={item.foodRule}
                          onChange={(e) =>
                            updateItemField(item.id, {
                              foodRule: e.target.value as FoodRule,
                            })
                          }
                          className="mt-0.5 w-full bg-transparent font-semibold text-slate-800 focus:outline-none"
                        >
                          <option value="after_food">After food</option>
                          <option value="before_food">Before food</option>
                          <option value="empty_stomach">Empty stomach</option>
                          <option value="with_water">With water</option>
                        </select>
                      </div>

                      <div className="rounded-lg bg-white p-2.5 border border-slate-200">
                        <label className="block text-[11px] font-semibold text-slate-400">
                          DURATION & PILLS
                        </label>
                        <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                          <input
                            type="number"
                            min={1}
                            max={180}
                            value={item.durationDays}
                            onChange={(e) =>
                              updateItemField(item.id, {
                                durationDays: Math.max(1, Number(e.target.value) || 1),
                              })
                            }
                            className="w-12 rounded border border-slate-200 px-1 py-0.5 text-center"
                          />
                          <span>days ({item.remainingPills} pills)</span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-2.5 rounded-lg bg-indigo-50/60 px-3 py-2 text-xs text-indigo-950">
                      <span className="font-semibold">Patient Explanation ({LANGUAGE_LABELS[patientLanguage].native}): </span>
                      {item.purpose[patientLanguage]} · {FOOD_RULE_LABELS[item.foodRule][patientLanguage]}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
