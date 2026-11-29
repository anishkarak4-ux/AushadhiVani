import { LANGUAGE_LABELS } from '../data/i18nCopy';
import type { LanguageCode } from '../types/aushadhi';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

export interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onaudiostart: (() => void) | null;
  onspeechstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

export type MicStatus = 'starting' | 'listening' | 'hearing_speech';

export interface MicSessionController {
  /** User explicitly stopped the mic: submit whatever speech was captured so far. */
  stopAndSubmit: () => void;
  /** Cancel/unmount cleanup: discard without invoking onResult or onError. */
  abort: () => void;
}

const FATAL_SPEECH_ERRORS = new Set([
  'not-allowed',
  'service-not-allowed',
  'audio-capture',
  'network',
  'language-not-supported',
]);

let activeAudioElement: HTMLAudioElement | null = null;
let ttsSessionId = 0;

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function splitTextIntoTtsChunks(text: string, maxLen = 160): string[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  if (cleaned.length <= maxLen) return [cleaned];

  const sentences = cleaned
    .split(/(?<=[।.?!,:;])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  let current = '';

  for (const sentence of sentences) {
    if (sentence.length > maxLen) {
      if (current) {
        chunks.push(current);
        current = '';
      }
      const words = sentence.split(' ');
      let part = '';
      for (const word of words) {
        if ((part ? `${part} ${word}` : word).length > maxLen) {
          if (part) chunks.push(part);
          part = word;
        } else {
          part = part ? `${part} ${word}` : word;
        }
      }
      if (part) chunks.push(part);
      continue;
    }

    const candidate = current ? `${current} ${sentence}` : sentence;
    if (candidate.length > maxLen) {
      chunks.push(current);
      current = sentence;
    } else {
      current = candidate;
    }
  }

  if (current) chunks.push(current);
  return chunks;
}

async function getBrowserVoices(): Promise<SpeechSynthesisVoice[]> {
  if (!isSpeechSynthesisSupported()) return [];
  const existing = window.speechSynthesis.getVoices();
  if (existing.length > 0) return existing;

  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      resolve(window.speechSynthesis.getVoices());
    };
    const timer = setTimeout(finish, 250);
    window.speechSynthesis.onvoiceschanged = () => {
      clearTimeout(timer);
      finish();
    };
  });
}

function findMatchingBrowserVoice(
  voices: SpeechSynthesisVoice[],
  language: LanguageCode
): SpeechSynthesisVoice | null {
  const targetLocale = LANGUAGE_LABELS[language].speechLocale.toLowerCase();
  return (
    voices.find((v) => v.lang.toLowerCase() === targetLocale) ??
    voices.find((v) => v.lang.toLowerCase().startsWith(`${language}-`)) ??
    voices.find((v) => v.lang.toLowerCase() === language) ??
    null
  );
}

async function playServerTtsSequence(
  text: string,
  language: LanguageCode,
  sessionId: number
): Promise<boolean> {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') {
    return false;
  }

  const chunks = splitTextIntoTtsChunks(text, 160);
  if (chunks.length === 0) return true;

  for (const chunk of chunks) {
    if (sessionId !== ttsSessionId) return true;

    const url = `/api/tts?lang=${encodeURIComponent(language)}&text=${encodeURIComponent(chunk)}`;
    const ok = await new Promise<boolean>((resolve) => {
      const audio = new Audio(url);
      activeAudioElement = audio;
      audio.onended = () => {
        if (activeAudioElement === audio) activeAudioElement = null;
        resolve(true);
      };
      audio.onerror = () => {
        if (activeAudioElement === audio) activeAudioElement = null;
        resolve(false);
      };
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          if (activeAudioElement === audio) activeAudioElement = null;
          resolve(false);
        });
      }
    });

    if (!ok) return false;
  }
  return true;
}

function speakWithBrowserSynthesis(
  text: string,
  language: LanguageCode,
  voice: SpeechSynthesisVoice | null,
  sessionId: number,
  onEnd?: () => void
): void {
  if (!isSpeechSynthesisSupported()) {
    onEnd?.();
    return;
  }

  window.speechSynthesis.cancel();
  setTimeout(() => {
    if (sessionId !== ttsSessionId) return;
    if (typeof window.speechSynthesis.resume === 'function') {
      window.speechSynthesis.resume();
    }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = LANGUAGE_LABELS[language].speechLocale;
    utterance.rate = language === 'en' ? 0.96 : 0.92;
    utterance.pitch = 1.0;
    if (voice) {
      utterance.voice = voice;
    }
    utterance.onend = () => {
      if (sessionId === ttsSessionId) onEnd?.();
    };
    utterance.onerror = () => {
      if (sessionId === ttsSessionId) onEnd?.();
    };
    window.speechSynthesis.speak(utterance);
  }, 40);
}

/**
 * Speaks text reliably across Windows, Mac, Linux, and Docker browsers:
 * - Uses native OS/Chrome voice when available for that language (e.g. Google Hindi / English).
 * - Automatically falls back to zero-key server audio (/api/tts) when the OS lacks a voice
 *   (common for Bengali bn-IN on Windows Chrome), then to browser speechSynthesis if offline.
 */
export function speakText(
  text: string,
  language: LanguageCode,
  onEnd?: () => void
): void {
  stopSpeaking();
  const sessionId = ++ttsSessionId;

  void (async () => {
    const voices = await getBrowserVoices();
    if (sessionId !== ttsSessionId) return;

    const matchedVoice = findMatchingBrowserVoice(voices, language);
    if (matchedVoice) {
      speakWithBrowserSynthesis(text, language, matchedVoice, sessionId, onEnd);
      return;
    }

    // No native voice installed for this language (e.g. Bengali on Windows Chrome) -> stream /api/tts MP3
    const playedViaServer = await playServerTtsSequence(text, language, sessionId);
    if (sessionId !== ttsSessionId) return;

    if (playedViaServer) {
      onEnd?.();
      return;
    }

    // Offline / static-host fallback
    speakWithBrowserSynthesis(text, language, null, sessionId, onEnd);
  })();
}

export function stopSpeaking(): void {
  ttsSessionId += 1;
  if (activeAudioElement) {
    try {
      activeAudioElement.pause();
      activeAudioElement.src = '';
    } catch {
      // ignore
    }
    activeAudioElement = null;
  }
  if (isSpeechSynthesisSupported()) {
    window.speechSynthesis.cancel();
  }
}

/**
 * Starts a resilient Web Speech Recognition session.
 * - Never auto-closes before the user starts speaking.
 * - Automatically restarts across browser `no-speech` / `onend` pauses until user stops
 *   or `postSpeechSilenceMs` elapses AFTER speech has already been captured.
 */
export function listenOnce(options: {
  language: LanguageCode;
  /** Optional silence timeout applied ONLY AFTER speech is detected. Null = manual stop only. */
  postSpeechSilenceMs?: number | null;
  onStatus?: (status: MicStatus) => void;
  onInterim?: (transcript: string) => void;
  onResult: (transcript: string, confidence: number) => void;
  onError: (friendlyMessage: string) => void;
}): MicSessionController {
  if (!isSpeechRecognitionSupported()) {
    options.onError(
      'Live browser microphone recognition is not available in this browser — use Chrome/Edge or the quick sample buttons.'
    );
    return { stopAndSubmit: () => {}, abort: () => {} };
  }

  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  const Recognition = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  if (!Recognition) {
    return { stopAndSubmit: () => {}, abort: () => {} };
  }

  let aborted = false;
  let stoppedByUser = false;
  let settled = false;
  let accumulatedFinal = '';
  let currentSegmentText = '';
  let latestConfidence = 0.9;
  let postSpeechTimer: ReturnType<typeof setTimeout> | null = null;
  let restartTimer: ReturnType<typeof setTimeout> | null = null;
  let activeRecognition: SpeechRecognitionInstance | null = null;

  const clearTimers = () => {
    if (postSpeechTimer) {
      clearTimeout(postSpeechTimer);
      postSpeechTimer = null;
    }
    if (restartTimer) {
      clearTimeout(restartTimer);
      restartTimer = null;
    }
  };

  const getCombinedTranscript = (): string => {
    return `${accumulatedFinal} ${currentSegmentText}`.replace(/\s+/g, ' ').trim();
  };

  const finish = () => {
    if (settled || aborted) return;
    settled = true;
    clearTimers();
    const combined = getCombinedTranscript();
    if (combined) {
      options.onResult(combined, latestConfidence);
    } else {
      options.onError(
        'No speech was captured before stopping. Tap the mic, speak clearly, then tap Stop.'
      );
    }
  };

  const fail = (message: string) => {
    if (settled || aborted) return;
    settled = true;
    clearTimers();
    options.onError(message);
  };

  const schedulePostSpeechAutoSubmit = () => {
    const ms = options.postSpeechSilenceMs;
    if (typeof ms !== 'number' || ms <= 0) return;
    if (postSpeechTimer) clearTimeout(postSpeechTimer);
    postSpeechTimer = setTimeout(() => {
      if (!settled && !aborted && getCombinedTranscript()) {
        stoppedByUser = true;
        try {
          activeRecognition?.stop();
        } catch {
          // ignore
        }
        finish();
      }
    }, ms);
  };

  const launchRecognitionSession = () => {
    if (settled || aborted || stoppedByUser) return;

    const recognition = new Recognition();
    activeRecognition = recognition;
    recognition.lang = LANGUAGE_LABELS[options.language].speechLocale;
    recognition.interimResults = true;
    recognition.continuous = true;
    recognition.maxAlternatives = 1;

    currentSegmentText = '';

    recognition.onaudiostart = () => {
      if (!settled && !aborted) {
        options.onStatus?.('listening');
      }
    };

    recognition.onspeechstart = () => {
      if (!settled && !aborted) {
        options.onStatus?.('hearing_speech');
      }
    };

    recognition.onresult = (event) => {
      if (settled || aborted) return;
      let segmentFinal = '';
      let segmentInterim = '';

      for (let i = 0; i < event.results.length; i++) {
        const result = event.results[i];
        const alt = result[0];
        if (!alt) continue;
        if (result.isFinal) {
          segmentFinal += `${alt.transcript} `;
          if (typeof alt.confidence === 'number' && alt.confidence > 0) {
            latestConfidence = alt.confidence;
          }
        } else {
          segmentInterim += `${alt.transcript} `;
        }
      }

      currentSegmentText = `${segmentFinal}${segmentInterim}`.trim();
      const combined = getCombinedTranscript();
      if (combined) {
        options.onStatus?.('hearing_speech');
        options.onInterim?.(combined);
        schedulePostSpeechAutoSubmit();
      }
    };

    recognition.onerror = (event) => {
      if (settled || aborted || stoppedByUser) return;

      if (event.error === 'no-speech' || event.error === 'aborted') {
        return;
      }

      if (FATAL_SPEECH_ERRORS.has(event.error)) {
        const errorMap: Record<string, string> = {
          'not-allowed':
            'Microphone permission denied. Allow mic access in browser settings or use the quick sample / tactile buttons.',
          'service-not-allowed':
            'Microphone speech service is blocked by browser privacy settings. Try Chrome/Edge or use Wispr Flow / sample buttons.',
          'audio-capture':
            'No working microphone was detected on this device. Check your Windows mic input or use sample buttons.',
          network:
            'Browser SpeechRecognition could not reach the speech service (network error). Use Wispr Flow directly inside the text box or click a sample button.',
          'language-not-supported':
            `Speech recognition locale (${LANGUAGE_LABELS[options.language].speechLocale}) is not supported on this browser; try English (India) or sample buttons.`,
        };
        fail(errorMap[event.error] ?? `Mic error (${event.error}).`);
      }
    };

    recognition.onend = () => {
      if (settled || aborted) return;

      if (currentSegmentText.trim()) {
        accumulatedFinal = `${accumulatedFinal} ${currentSegmentText}`.replace(/\s+/g, ' ').trim();
        currentSegmentText = '';
      }

      if (stoppedByUser) {
        finish();
        return;
      }

      restartTimer = setTimeout(() => {
        if (!settled && !aborted && !stoppedByUser) {
          launchRecognitionSession();
        }
      }, 120);
    };

    options.onStatus?.('starting');
    try {
      recognition.start();
    } catch {
      fail('Could not start microphone capture. Check browser permissions or retry.');
    }
  };

  launchRecognitionSession();

  return {
    stopAndSubmit: () => {
      if (settled || aborted) return;
      stoppedByUser = true;
      clearTimers();
      try {
        activeRecognition?.stop();
      } catch {
        // ignore
      }
      finish();
    },
    abort: () => {
      if (settled || aborted) return;
      aborted = true;
      settled = true;
      clearTimers();
      try {
        activeRecognition?.abort ? activeRecognition.abort() : activeRecognition?.stop();
      } catch {
        // ignore
      }
    },
  };
}
