import { useState } from 'react';
import {
  DISCUSSION_OPTIONS,
  VOTE_OPTIONS,
  type DiscussionChoice,
  type NarratorSettings,
  type VoiceBackend,
  type VoteChoice,
} from '../narrator/types';

interface NarratorSettingsPanelProps {
  settings: NarratorSettings;
  onChange: (patch: Partial<NarratorSettings>) => void;
  onTestVoice: () => void;
}

const SARVAM_SPEAKERS = [
  { id: 'anushka', label: 'Anushka (Female)' },
  { id: 'manisha', label: 'Manisha (Female)' },
  { id: 'vidya', label: 'Vidya (Female)' },
  { id: 'arya', label: 'Arya (Female)' },
  { id: 'abhilash', label: 'Abhilash (Male)' },
  { id: 'karun', label: 'Karun (Male)' },
  { id: 'hitesh', label: 'Hitesh (Male)' },
];

export function NarratorSettingsPanel({
  settings,
  onChange,
  onTestVoice,
}: NarratorSettingsPanelProps) {
  const [showVoiceConfig, setShowVoiceConfig] = useState(false);

  return (
    <div className="panel flex flex-col gap-4 p-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="eyebrow">Hinglish Narrator</p>
          <p className="mt-1 text-xs text-ash">
            {settings.enabled
              ? 'Speaks eyes-closed cues, funny kills & timers'
              : 'Narrator audio is turned off'}
          </p>
        </div>
        <button
          type="button"
          className={`chip !w-auto !px-4 !py-2 text-xs uppercase tracking-widest ${
            settings.enabled ? 'chip-selected text-gold' : 'text-ash'
          }`}
          onClick={() => onChange({ enabled: !settings.enabled })}
        >
          {settings.enabled ? 'On' : 'Off'}
        </button>
      </div>

      {settings.enabled && (
        <>
          <div>
            <p className="mb-2 text-[0.68rem] uppercase tracking-[0.24em] text-slate">
              Discussion time
            </p>
            <div className="grid grid-cols-3 gap-2">
              {DISCUSSION_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`chip justify-center !py-2.5 text-xs ${
                    settings.discussion === opt.value ? 'chip-selected text-gold' : 'text-parchment'
                  }`}
                  onClick={() => onChange({ discussion: opt.value as DiscussionChoice })}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-2 text-[0.68rem] uppercase tracking-[0.24em] text-slate">
              Voting timer
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {VOTE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`chip justify-center !py-2.5 text-xs ${
                    settings.vote === opt.value ? 'chip-selected text-gold' : 'text-parchment'
                  }`}
                  onClick={() => onChange({ vote: opt.value as VoteChoice })}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="btn !w-auto !px-4 !py-2.5 text-xs"
              onClick={onTestVoice}
            >
              🔊 Test voice
            </button>
            <button
              type="button"
              className="btn btn-ghost !w-auto !px-4 !py-2.5 text-xs"
              onClick={() => setShowVoiceConfig((v) => !v)}
            >
              {showVoiceConfig ? 'Hide voice setup' : 'Voice quality setup'}
            </button>
          </div>

          {showVoiceConfig && (
            <div className="panel-inset flex flex-col gap-3 p-4 text-xs">
              <p className="leading-relaxed text-ash">
                Default uses your browser&apos;s best <span className="text-parchment">Indian accent voice</span>.
                For studio human-like Hinglish, add a <span className="text-gold">Sarvam AI</span> key
                (stored only on this device) or a proxy URL.
              </p>

              <div className="flex flex-wrap gap-2">
                {(['auto', 'sarvam', 'browser'] as VoiceBackend[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    className={`chip !w-auto !px-3 !py-1.5 uppercase tracking-wider ${
                      settings.backend === mode ? 'chip-selected text-gold' : 'text-ash'
                    }`}
                    onClick={() => onChange({ backend: mode })}
                  >
                    {mode}
                  </button>
                ))}
              </div>

              {settings.backend !== 'browser' && (
                <>
                  <label className="flex flex-col gap-1">
                    <span className="text-[0.65rem] uppercase tracking-[0.2em] text-slate">
                      Sarvam AI API key (optional)
                    </span>
                    <input
                      type="password"
                      className="field !py-2 text-xs"
                      value={settings.sarvamApiKey}
                      onChange={(e) => onChange({ sarvamApiKey: e.target.value })}
                      placeholder="Paste key for human-like Hinglish voice"
                      autoComplete="off"
                    />
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-[0.65rem] uppercase tracking-[0.2em] text-slate">
                      Narrator voice
                    </span>
                    <select
                      className="field !py-2 text-xs"
                      value={settings.speaker}
                      onChange={(e) => onChange({ speaker: e.target.value })}
                    >
                      {SARVAM_SPEAKERS.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-[0.65rem] uppercase tracking-[0.2em] text-slate">
                      Custom TTS proxy URL (optional)
                    </span>
                    <input
                      type="url"
                      className="field !py-2 text-xs"
                      value={settings.ttsEndpoint}
                      onChange={(e) => onChange({ ttsEndpoint: e.target.value })}
                      placeholder="https://your-worker.example.com/tts"
                      autoComplete="off"
                    />
                  </label>
                </>
              )}

              <label className="flex items-center gap-3">
                <span className="text-[0.65rem] uppercase tracking-[0.2em] text-slate">
                  Pace ({settings.rate.toFixed(2)}x)
                </span>
                <input
                  type="range"
                  min={0.8}
                  max={1.2}
                  step={0.02}
                  value={settings.rate}
                  onChange={(e) => onChange({ rate: Number(e.target.value) })}
                  className="flex-1 accent-gold"
                />
              </label>
            </div>
          )}
        </>
      )}
    </div>
  );
}
