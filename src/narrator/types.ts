export type VoiceBackend = 'auto' | 'sarvam' | 'browser';

export type DiscussionChoice = '1m' | '2m' | '3m' | '5m' | '6m' | 'manual';
export type VoteChoice = 'wait' | '35s' | '60s' | '120s';

export interface NarratorSettings {
  enabled: boolean;
  muted: boolean;
  volume: number;
  rate: number;
  /** Discussion duration preset. Defaults to 5 minutes per user preference. */
  discussion: DiscussionChoice;
  /** Voting duration preset. Defaults to 'wait' (wait until everyone votes). */
  vote: VoteChoice;
  /** Voice backend: 'auto' uses Sarvam AI if key/endpoint is configured, else best Indian browser voice. */
  backend: VoiceBackend;
  /** Optional Sarvam AI API key stored only on the narrator/host device. */
  sarvamApiKey: string;
  /** Optional custom proxy URL accepting POST { text, language_code, speaker } -> audio bytes or JSON { audios: [base64] }. */
  ttsEndpoint: string;
  /** Sarvam speaker voice name (e.g. 'anushka', 'abhilash', 'manisha', 'vidya', 'arya', 'karun', 'hitesh'). */
  speaker: string;
}

export const DEFAULT_NARRATOR_SETTINGS: NarratorSettings = {
  enabled: true,
  muted: false,
  volume: 1,
  rate: 0.98,
  discussion: '5m',
  vote: 'wait',
  backend: 'auto',
  sarvamApiKey: '',
  ttsEndpoint: (import.meta.env.VITE_TTS_ENDPOINT as string | undefined) ?? '',
  speaker: 'anushka',
};

export const DISCUSSION_OPTIONS: { value: DiscussionChoice; label: string; ms: number }[] = [
  { value: '1m', label: '1 min', ms: 60_000 },
  { value: '2m', label: '2 min', ms: 120_000 },
  { value: '3m', label: '3 min', ms: 180_000 },
  { value: '5m', label: '5 min', ms: 300_000 },
  { value: '6m', label: '6 min', ms: 360_000 },
  { value: 'manual', label: 'Manual', ms: 0 },
];

export const VOTE_OPTIONS: { value: VoteChoice; label: string; ms: number }[] = [
  { value: 'wait', label: 'Wait all', ms: 0 },
  { value: '35s', label: '35 sec', ms: 35_000 },
  { value: '60s', label: '1 min', ms: 60_000 },
  { value: '120s', label: '2 min', ms: 120_000 },
];

export function discussionChoiceToMs(choice: DiscussionChoice): number {
  return DISCUSSION_OPTIONS.find((o) => o.value === choice)?.ms ?? 300_000;
}

export function voteChoiceToMs(choice: VoteChoice): number {
  return VOTE_OPTIONS.find((o) => o.value === choice)?.ms ?? 0;
}

const STORAGE_KEY = 'traitor.narrator.v1';

export function loadNarratorSettings(): NarratorSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_NARRATOR_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<NarratorSettings>;
    return {
      ...DEFAULT_NARRATOR_SETTINGS,
      ...parsed,
      volume: typeof parsed.volume === 'number' ? Math.min(1, Math.max(0, parsed.volume)) : 1,
      rate: typeof parsed.rate === 'number' ? Math.min(1.3, Math.max(0.75, parsed.rate)) : 0.98,
    };
  } catch {
    return { ...DEFAULT_NARRATOR_SETTINGS };
  }
}

export function saveNarratorSettings(settings: NarratorSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    /* ignore storage quota issues */
  }
}
