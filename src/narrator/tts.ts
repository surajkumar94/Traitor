import type { NarratorSettings } from './types';

export interface SpeakItem {
  text: string;
  /** Optional silence pause after speaking this line (ms). */
  pauseAfterMs?: number;
}

export interface SpeechCallbacks {
  onSubtitle?: (text: string | null) => void;
  onSpeakingChange?: (speaking: boolean) => void;
}

/**
 * Picks the best available Indian-accent / Hindi-English browser voice.
 * Prefers natural Google/Microsoft neural-style voices on laptop/tablet browsers.
 */
function pickIndianVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (voices.length === 0) return null;

  const score = (v: SpeechSynthesisVoice): number => {
    const lang = v.lang.toLowerCase();
    const name = v.name.toLowerCase();
    let s = 0;
    if (lang === 'en-in') s += 100;
    else if (lang === 'hi-in') s += 95;
    else if (lang.startsWith('en-in') || lang.startsWith('hi')) s += 80;
    else if (lang.includes('in')) s += 50;
    else if (lang.startsWith('en')) s += 10;

    if (name.includes('natural')) s += 40;
    if (name.includes('online')) s += 30;
    if (name.includes('google')) s += 25;
    if (name.includes('prabhat') || name.includes('neerja') || name.includes('madhur') || name.includes('swara')) s += 35;
    if (name.includes('heera') || name.includes('ravi') || name.includes('lekha') || name.includes('rishi')) s += 20;
    if (name.includes('microsoft')) s += 15;
    return s;
  };

  return [...voices].sort((a, b) => score(b) - score(a))[0] ?? null;
}

function base64ToBlob(base64: string, mime = 'audio/wav'): Blob {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

function delay(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted || ms <= 0) {
      resolve();
      return;
    }
    const timer = window.setTimeout(resolve, ms);
    signal.addEventListener(
      'abort',
      () => {
        window.clearTimeout(timer);
        resolve();
      },
      { once: true },
    );
  });
}

/**
 * Queued, cancellable Hinglish TTS engine.
 * - Uses Sarvam AI (direct BYOK) or a custom proxy endpoint when configured.
 * - Caches synthesized audio in memory so repeated cues play instantaneously.
 * - Gracefully falls back to the best available Indian-accent browser voice.
 * - Never blocks or crashes the game if audio fails or is blocked by autoplay policy.
 */
export class NarratorAudio {
  private settings: NarratorSettings;
  private callbacks: SpeechCallbacks;
  private audioCache = new Map<string, string>();
  private generation = 0;
  private currentAbort: AbortController | null = null;
  private currentAudio: HTMLAudioElement | null = null;
  private lastLines: SpeakItem[] = [];
  private unlocked = false;

  constructor(settings: NarratorSettings, callbacks: SpeechCallbacks = {}) {
    this.settings = settings;
    this.callbacks = callbacks;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      // Warm up voice list on Chromium browsers where it loads asynchronously.
      window.speechSynthesis.getVoices();
      window.speechSynthesis.onvoiceschanged = () => {
        window.speechSynthesis.getVoices();
      };
    }
  }

  updateSettings(next: NarratorSettings): void {
    this.settings = next;
    if (this.currentAudio) {
      this.currentAudio.volume = next.muted ? 0 : next.volume;
    }
    if (next.muted) this.stop();
  }

  /** Call inside a direct user click/tap so Safari & Chrome allow future playback. */
  unlock(): void {
    if (this.unlocked) return;
    this.unlocked = true;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        const buf = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.connect(ctx.destination);
        src.start(0);
        void ctx.resume().catch(() => undefined);
      }
    } catch {
      /* ignore */
    }
  }

  private cacheKey(text: string): string {
    return `${this.settings.backend}|${this.settings.ttsEndpoint}|${this.settings.speaker}|${text}`;
  }

  private usesCloud(): boolean {
    if (this.settings.backend === 'browser') return false;
    return Boolean(this.settings.ttsEndpoint.trim() || this.settings.sarvamApiKey.trim());
  }

  /** Fetches audio from Sarvam AI or a custom TTS proxy endpoint and caches an object URL. */
  private async fetchCloudAudio(text: string, signal: AbortSignal): Promise<string | null> {
    const key = this.cacheKey(text);
    const cached = this.audioCache.get(key);
    if (cached) return cached;

    const endpoint = this.settings.ttsEndpoint.trim();
    const apiKey = this.settings.sarvamApiKey.trim();

    try {
      if (endpoint) {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text,
            language_code: 'hi-IN',
            speaker: this.settings.speaker || 'anushka',
          }),
          signal,
        });
        if (!res.ok) return null;
        const contentType = res.headers.get('content-type') ?? '';
        let url: string;
        if (contentType.includes('application/json')) {
          const data = (await res.json()) as { audios?: string[]; audio?: string };
          const b64 = data.audios?.[0] ?? data.audio;
          if (!b64) return null;
          url = URL.createObjectURL(base64ToBlob(b64));
        } else {
          const blob = await res.blob();
          url = URL.createObjectURL(blob);
        }
        this.remember(key, url);
        return url;
      }

      if (apiKey) {
        const res = await fetch('https://api.sarvam.ai/text-to-speech', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'api-subscription-key': apiKey,
          },
          body: JSON.stringify({
            inputs: [text],
            target_language_code: 'hi-IN',
            speaker: this.settings.speaker || 'anushka',
            model: 'bulbul:v2',
            pace: this.settings.rate,
            enable_preprocessing: true,
          }),
          signal,
        });
        if (!res.ok) return null;
        const data = (await res.json()) as { audios?: string[] };
        const b64 = data.audios?.[0];
        if (!b64) return null;
        const url = URL.createObjectURL(base64ToBlob(b64, 'audio/wav'));
        this.remember(key, url);
        return url;
      }
    } catch {
      return null;
    }

    return null;
  }

  private remember(key: string, url: string): void {
    this.audioCache.set(key, url);
    if (this.audioCache.size > 40) {
      const oldest = this.audioCache.keys().next().value;
      if (oldest) {
        const oldUrl = this.audioCache.get(oldest);
        if (oldUrl) URL.revokeObjectURL(oldUrl);
        this.audioCache.delete(oldest);
      }
    }
  }

  /** Pre-warms cloud TTS audio during suspense pauses so dawn speaks with zero latency. */
  prefetch(text: string): void {
    if (!this.settings.enabled || !this.usesCloud()) return;
    if (this.audioCache.has(this.cacheKey(text))) return;
    const ac = new AbortController();
    void this.fetchCloudAudio(text, ac.signal);
  }

  private playUrl(url: string, signal: AbortSignal): Promise<boolean> {
    return new Promise((resolve) => {
      if (signal.aborted) {
        resolve(false);
        return;
      }
      const audio = new Audio(url);
      audio.volume = this.settings.muted ? 0 : this.settings.volume;
      audio.playbackRate = 1;
      this.currentAudio = audio;

      const finish = (ok: boolean): void => {
        if (this.currentAudio === audio) this.currentAudio = null;
        audio.onended = null;
        audio.onerror = null;
        resolve(ok);
      };

      const onAbort = (): void => {
        try {
          audio.pause();
        } catch {
          /* ignore */
        }
        finish(false);
      };

      signal.addEventListener('abort', onAbort, { once: true });
      audio.onended = () => {
        signal.removeEventListener('abort', onAbort);
        finish(true);
      };
      audio.onerror = () => {
        signal.removeEventListener('abort', onAbort);
        finish(false);
      };
      audio.play().catch(() => {
        signal.removeEventListener('abort', onAbort);
        finish(false);
      });
    });
  }

  private playBrowserSpeech(text: string, signal: AbortSignal): Promise<void> {
    return new Promise((resolve) => {
      if (
        signal.aborted ||
        typeof window === 'undefined' ||
        !('speechSynthesis' in window)
      ) {
        resolve();
        return;
      }

      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        const voice = pickIndianVoice();
        if (voice) {
          utter.voice = voice;
          utter.lang = voice.lang;
        } else {
          utter.lang = 'en-IN';
        }
        utter.volume = this.settings.muted ? 0 : this.settings.volume;
        utter.rate = this.settings.rate;
        utter.pitch = 1.0;

        let settled = false;
        const done = (): void => {
          if (settled) return;
          settled = true;
          resolve();
        };

        const onAbort = (): void => {
          try {
            window.speechSynthesis.cancel();
          } catch {
            /* ignore */
          }
          done();
        };

        signal.addEventListener('abort', onAbort, { once: true });
        utter.onend = () => {
          signal.removeEventListener('abort', onAbort);
          done();
        };
        utter.onerror = () => {
          signal.removeEventListener('abort', onAbort);
          done();
        };
        window.speechSynthesis.speak(utter);
      } catch {
        resolve();
      }
    });
  }

  /** Cancels any ongoing speech and immediately speaks the given sequence of lines. */
  speak(items: SpeakItem[], remember = true): void {
    const cleanItems = items.filter((item) => item.text.trim().length > 0);
    if (cleanItems.length === 0) return;
    if (remember) this.lastLines = cleanItems;

    this.stop();
    if (!this.settings.enabled) return;

    const myGen = ++this.generation;
    const ac = new AbortController();
    this.currentAbort = ac;

    this.callbacks.onSpeakingChange?.(true);

    void (async () => {
      for (const item of cleanItems) {
        if (ac.signal.aborted || myGen !== this.generation) break;
        this.callbacks.onSubtitle?.(item.text);

        if (!this.settings.muted) {
          let playedCloud = false;
          if (this.usesCloud()) {
            const url = await this.fetchCloudAudio(item.text, ac.signal);
            if (url && !ac.signal.aborted && myGen === this.generation) {
              playedCloud = await this.playUrl(url, ac.signal);
            }
          }
          if (!playedCloud && !ac.signal.aborted && myGen === this.generation) {
            await this.playBrowserSpeech(item.text, ac.signal);
          }
        } else {
          // Keep subtitle visible briefly when muted.
          await delay(Math.min(4_500, Math.max(1_800, item.text.length * 45)), ac.signal);
        }

        if (item.pauseAfterMs && !ac.signal.aborted && myGen === this.generation) {
          await delay(item.pauseAfterMs, ac.signal);
        }
      }

      if (myGen === this.generation) {
        this.callbacks.onSpeakingChange?.(false);
      }
    })();
  }

  replay(): void {
    if (this.lastLines.length > 0) this.speak(this.lastLines, false);
  }

  stop(): void {
    this.generation += 1;
    if (this.currentAbort) {
      this.currentAbort.abort();
      this.currentAbort = null;
    }
    if (this.currentAudio) {
      try {
        this.currentAudio.pause();
      } catch {
        /* ignore */
      }
      this.currentAudio = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        /* ignore */
      }
    }
    this.callbacks.onSpeakingChange?.(false);
  }

  destroy(): void {
    this.stop();
    for (const url of this.audioCache.values()) {
      URL.revokeObjectURL(url);
    }
    this.audioCache.clear();
  }
}
