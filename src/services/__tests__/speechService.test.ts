import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  listenOnce,
  speakText,
  splitTextIntoTtsChunks,
  stopSpeaking,
  type SpeechRecognitionInstance,
} from '../speechService';

let createdInstances: MockSpeechRecognition[] = [];

class MockSpeechRecognition implements SpeechRecognitionInstance {
  lang = 'en-IN';
  interimResults = false;
  continuous = false;
  maxAlternatives = 1;
  onaudiostart: (() => void) | null = null;
  onspeechstart: (() => void) | null = null;
  onresult: ((event: any) => void) | null = null;
  onerror: ((event: { error: string }) => void) | null = null;
  onend: (() => void) | null = null;
  started = false;
  stopped = false;

  constructor() {
    createdInstances.push(this);
  }

  start() {
    this.started = true;
    this.onaudiostart?.();
  }

  stop() {
    this.stopped = true;
  }

  emitResult(transcript: string, isFinal = true, confidence = 0.92) {
    this.onspeechstart?.();
    this.onresult?.({
      results: {
        length: 1,
        0: {
          isFinal,
          length: 1,
          0: { transcript, confidence },
        },
      },
    });
  }

  emitError(error: string) {
    this.onerror?.({ error });
  }

  emitEnd() {
    this.onend?.();
  }
}

beforeEach(() => {
  vi.useFakeTimers();
  createdInstances = [];
  (globalThis as any).window = {
    SpeechRecognition: MockSpeechRecognition,
  };
});

afterEach(() => {
  vi.useRealTimers();
  delete (globalThis as any).window;
});

describe('speechService mic session stability', () => {
  it('stays open indefinitely in manual Doctor mode even across silence and browser onend pauses', () => {
    const onResult = vi.fn();
    const onError = vi.fn();
    const onInterim = vi.fn();

    const controller = listenOnce({
      language: 'en',
      postSpeechSilenceMs: null,
      onInterim,
      onResult,
      onError,
    });

    // Wait 10 seconds before speaking — must NOT close or error
    vi.advanceTimersByTime(10000);
    expect(onError).not.toHaveBeenCalled();
    expect(onResult).not.toHaveBeenCalled();

    // Browser fires no-speech + onend pause — should auto-restart seamlessly
    createdInstances[0].emitError('no-speech');
    createdInstances[0].emitEnd();
    vi.advanceTimersByTime(200);
    expect(createdInstances).toHaveLength(2);
    expect(onError).not.toHaveBeenCalled();

    // User speaks first medicine, browser pauses/ends, then speaks second medicine
    createdInstances[1].emitResult('Metformin 500, subah-shaam,', true);
    createdInstances[1].emitEnd();
    vi.advanceTimersByTime(200);
    expect(createdInstances).toHaveLength(3);

    createdInstances[2].emitResult('Amlodipine 5, raat ko ek.', true);
    expect(onInterim).toHaveBeenLastCalledWith(
      'Metformin 500, subah-shaam, Amlodipine 5, raat ko ek.'
    );

    // Even after 10 more seconds of pause, Doctor mic does NOT auto-close
    vi.advanceTimersByTime(10000);
    expect(onResult).not.toHaveBeenCalled();

    // Doctor taps Stop -> submits full combined transcript!
    controller.stopAndSubmit();
    expect(onResult).toHaveBeenCalledTimes(1);
    expect(onResult).toHaveBeenCalledWith(
      'Metformin 500, subah-shaam, Amlodipine 5, raat ko ek.',
      0.92
    );
    expect(onError).not.toHaveBeenCalled();
  });

  it('waits patiently before patient speaks, then auto-submits only AFTER speech pauses', () => {
    const onResult = vi.fn();
    const onError = vi.fn();

    listenOnce({
      language: 'hi',
      postSpeechSilenceMs: 2500,
      onResult,
      onError,
    });

    // 8 seconds before patient starts talking -> stays open!
    vi.advanceTimersByTime(8000);
    expect(onResult).not.toHaveBeenCalled();
    expect(onError).not.toHaveBeenCalled();

    // Patient speaks "Kha li"
    createdInstances[0].emitResult('Kha li', true);
    vi.advanceTimersByTime(2000);
    expect(onResult).not.toHaveBeenCalled();

    // 2.5s post-speech silence elapses -> submits cleanly
    vi.advanceTimersByTime(600);
    expect(onResult).toHaveBeenCalledWith('Kha li', 0.92);
  });

  it('aborts silently on unmount without calling onResult or onError', () => {
    const onResult = vi.fn();
    const onError = vi.fn();

    const controller = listenOnce({
      language: 'en',
      postSpeechSilenceMs: null,
      onResult,
      onError,
    });
    createdInstances[0].emitResult('Metformin', false);
    controller.abort();
    vi.advanceTimersByTime(5000);

    expect(onResult).not.toHaveBeenCalled();
    expect(onError).not.toHaveBeenCalled();
  });

  it('reports friendly error immediately on fatal permission denial', () => {
    const onResult = vi.fn();
    const onError = vi.fn();

    listenOnce({
      language: 'en',
      postSpeechSilenceMs: null,
      onResult,
      onError,
    });

    createdInstances[0].emitError('not-allowed');
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError.mock.calls[0][0]).toContain('Microphone permission denied');
  });
});

describe('speechService Bengali/multilingual TTS fallback', () => {
  it('splits long Bengali prescription readouts into <=160 char chunks cleanly', () => {
    const longText =
      'নমস্কার। আপনার ডাক্তারবাবু এই ওষুধগুলো দিয়েছেন: ওষুধ ১: Metformin 500 mg। এটি রক্তের সুগার নিয়ন্ত্রণে রাখার জন্য। এটি সকাল (9:00 AM), রাত (9:00 PM), খাবারের পর খাবেন। সতর্কতা: পেটের অস্বস্তি এড়াতে সবসময় খাবারের পর খান।';
    const chunks = splitTextIntoTtsChunks(longText, 160);
    expect(chunks.length).toBeGreaterThan(1);
    for (const c of chunks) {
      expect(c.length).toBeLessThanOrEqual(160);
    }
  });

  it('routes Bengali TTS to /api/tts MP3 chunks when OS has no bn voice installed', async () => {
    vi.useRealTimers();
    const playedUrls: string[] = [];

    class MockAudio {
      src = '';
      onended: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(url: string) {
        this.src = url;
        playedUrls.push(url);
      }
      play() {
        setTimeout(() => this.onended?.(), 5);
        return Promise.resolve();
      }
      pause() {}
    }

    (globalThis as any).Audio = MockAudio;
    (globalThis as any).window.speechSynthesis = {
      getVoices: () => [{ lang: 'en-US', name: 'Microsoft David' }],
      cancel: vi.fn(),
      speak: vi.fn(),
    };

    const done = new Promise<void>((resolve) => {
      speakText('সকাল ৯টা বেজেছে। খাবারের পর ওষুধ খান।', 'bn', resolve);
    });
    await done;

    expect(playedUrls.length).toBeGreaterThanOrEqual(1);
    expect(playedUrls[0]).toContain('/api/tts?lang=bn&text=');
    stopSpeaking();
    delete (globalThis as any).Audio;
  });
});
