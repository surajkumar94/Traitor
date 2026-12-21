import { useCallback, useEffect, useRef, useState } from 'react';
import type { PlayerView } from '../game/views';
import {
  DAY_HALFWAY_LINES,
  DAY_LAST_30_LINES,
  DAY_LAST_MINUTE_LINES,
  DAY_MANUAL_LINES,
  DAY_START_LINES,
  EVENT_LINES,
  INNOCENT_WIN_LINES,
  KILL_STORY_LINES,
  NIGHT_CLOSE_LINES,
  NIGHT_TRAITORS_OPEN_LINES,
  NIGHT_WAKE_LINES,
  QUIET_NIGHT_LINES,
  REVEAL_LINES,
  SHIELD_SAVE_LINES,
  SILENCE_END_LINES,
  SPLIT_NIGHT_LINES,
  ScriptDeck,
  TEST_LINES,
  TRAITOR_WIN_LINES,
  VOTE_NO_VOTES_LINES,
  VOTE_SKIP_LINES,
  VOTE_START_TIMED_LINES,
  VOTE_START_WAIT_LINES,
  VOTE_TIE_LINES,
  formatMinutesText,
  speakableName,
  verdictLine,
} from '../narrator/scripts';
import { NarratorAudio } from '../narrator/tts';
import type { NarratorSettings } from '../narrator/types';
import { discussionChoiceToMs, voteChoiceToMs } from '../narrator/types';

export interface NarratorController {
  subtitle: string | null;
  speaking: boolean;
  unlock: () => void;
  testVoice: () => void;
  replay: () => void;
  stop: () => void;
}

/**
 * Watches public game state transitions on the host device and drives the
 * Hinglish narrator. Only reads public fields from `PlayerView` — never leaks
 * secret roles, items, scans, or traitor chat.
 */
export function useNarrator(
  view: PlayerView | null,
  settings: NarratorSettings,
  isHost: boolean,
): NarratorController {
  const [subtitle, setSubtitle] = useState<string | null>(null);
  const [speaking, setSpeaking] = useState(false);

  const deckRef = useRef(new ScriptDeck());
  const audioRef = useRef<NarratorAudio | null>(null);
  const prevPhaseRef = useRef<string | null>(null);
  const prevSilentRef = useRef<boolean>(false);
  const prevRoundRef = useRef<number>(-1);
  const remindersRef = useRef<Set<string>>(new Set());

  if (!audioRef.current) {
    audioRef.current = new NarratorAudio(settings, {
      onSubtitle: (text) => setSubtitle(text),
      onSpeakingChange: (active) => setSpeaking(active),
    });
  }

  useEffect(() => {
    audioRef.current?.updateSettings(settings);
  }, [settings]);

  useEffect(() => {
    return () => {
      audioRef.current?.destroy();
      audioRef.current = null;
    };
  }, []);

  const unlock = useCallback(() => {
    audioRef.current?.unlock();
  }, []);

  const testVoice = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.unlock();
    const line = deckRef.current.pick('test', TEST_LINES);
    audio.speak([{ text: line }], true);
  }, []);

  const replay = useCallback(() => {
    audioRef.current?.unlock();
    audioRef.current?.replay();
  }, []);

  const stop = useCallback(() => {
    audioRef.current?.stop();
  }, []);

  // Phase & sub-stage narration
  useEffect(() => {
    if (!isHost || !view || !settings.enabled) return;
    const audio = audioRef.current;
    if (!audio) return;
    const deck = deckRef.current;

    const phase = view.phase;
    const prevPhase = prevPhaseRef.current;
    const prevSilent = prevSilentRef.current;
    const prevRound = prevRoundRef.current;

    const phaseChanged = phase !== prevPhase || (phase === 'night' && view.round !== prevRound);
    const silenceEnded = phase === 'day' && prevSilent && !view.daySilent;

    prevPhaseRef.current = phase;
    prevSilentRef.current = view.daySilent;
    prevRoundRef.current = view.round;

    if (phase === 'lobby') {
      remindersRef.current.clear();
      setSubtitle(null);
      return;
    }

    if (silenceEnded) {
      remindersRef.current.clear();
      const line = deck.pick('silenceEnd', SILENCE_END_LINES);
      const durMs = discussionChoiceToMs(settings.discussion);
      const timeLine =
        durMs > 0
          ? deck
              .pick('dayStart', DAY_START_LINES)
              .replace('{time}', formatMinutesText(durMs))
          : deck.pick('dayManual', DAY_MANUAL_LINES);
      audio.speak([{ text: line, pauseAfterMs: 600 }, { text: timeLine }]);
      return;
    }

    if (!phaseChanged) return;
    remindersRef.current.clear();

    switch (phase) {
      case 'reveal': {
        deck.reset();
        audio.speak([{ text: deck.pick('reveal', REVEAL_LINES) }]);
        // Warm up static night cues in background for instant playback.
        audio.prefetch(NIGHT_CLOSE_LINES[0]!);
        audio.prefetch(NIGHT_TRAITORS_OPEN_LINES[0]!);
        audio.prefetch(NIGHT_WAKE_LINES[0]!);
        break;
      }

      case 'event': {
        if (view.activeEvent) {
          audio.speak([{ text: deck.pick(`evt:${view.activeEvent}`, EVENT_LINES[view.activeEvent]) }]);
        }
        break;
      }

      case 'night': {
        audio.speak([
          { text: deck.pick('nightClose', NIGHT_CLOSE_LINES), pauseAfterMs: 2_500 },
          { text: deck.pick('nightOpen', NIGHT_TRAITORS_OPEN_LINES) },
        ]);
        break;
      }

      case 'morning': {
        const wake = deck.pick('nightWake', NIGHT_WAKE_LINES);
        const morning = view.morning;
        let reportLine = deck.pick('quietNight', QUIET_NIGHT_LINES);
        if (morning?.victimName) {
          const name = speakableName(morning.victimName);
          reportLine = deck
            .pick('killStory', KILL_STORY_LINES)
            .replaceAll('{victim}', name);
        } else if (morning?.shieldHeld) {
          reportLine = deck.pick('shieldSave', SHIELD_SAVE_LINES);
        } else if (morning?.split) {
          reportLine = deck.pick('splitNight', SPLIT_NIGHT_LINES);
        }
        audio.speak([
          { text: wake, pauseAfterMs: 1_200 },
          { text: reportLine },
        ]);
        break;
      }

      case 'day': {
        if (view.daySilent) {
          audio.speak([{ text: deck.pick('evt:silence', EVENT_LINES.silence) }]);
        } else {
          const durMs = discussionChoiceToMs(settings.discussion);
          const line =
            durMs > 0
              ? deck
                  .pick('dayStart', DAY_START_LINES)
                  .replace('{time}', formatMinutesText(durMs))
              : deck.pick('dayManual', DAY_MANUAL_LINES);
          audio.speak([{ text: line }]);
        }
        break;
      }

      case 'vote': {
        if (view.activeEvent === 'fastVote') {
          audio.speak([{ text: deck.pick('evt:fastVote', EVENT_LINES.fastVote) }]);
        } else {
          const isWait = voteChoiceToMs(settings.vote) === 0;
          audio.speak([
            {
              text: isWait
                ? deck.pick('voteWait', VOTE_START_WAIT_LINES)
                : deck.pick('voteTimed', VOTE_START_TIMED_LINES),
            },
          ]);
        }
        break;
      }

      case 'verdict': {
        const report = view.lastVote;
        if (!report) break;
        if (report.eliminatedNames.length === 0) {
          if (report.tied) audio.speak([{ text: deck.pick('tie', VOTE_TIE_LINES) }]);
          else if (report.skipWon) audio.speak([{ text: deck.pick('skip', VOTE_SKIP_LINES) }]);
          else audio.speak([{ text: deck.pick('noVote', VOTE_NO_VOTES_LINES) }]);
          break;
        }
        const line = verdictLine(
          report.eliminatedNames,
          report.eliminatedRoles,
          report.rolesHidden,
          deck,
        );
        audio.speak([{ text: line }]);
        break;
      }

      case 'gameover': {
        const lines = view.winner === 'innocent' ? INNOCENT_WIN_LINES : TRAITOR_WIN_LINES;
        audio.speak([{ text: deck.pick(`win:${view.winner}`, lines) }]);
        break;
      }
    }
  }, [isHost, view, settings.enabled, settings.discussion, settings.vote]);

  // Discussion timer nudges (halfway, last 1 min, last 30 sec)
  useEffect(() => {
    if (!isHost || !view || !settings.enabled) return;
    if (view.phase !== 'day' || view.daySilent || view.phaseEndsAt === null) return;
    const totalMs = discussionChoiceToMs(settings.discussion);
    if (totalMs < 120_000) return;

    const id = window.setInterval(() => {
      const audio = audioRef.current;
      if (!audio || !view.phaseEndsAt) return;
      const remainingSec = Math.ceil((view.phaseEndsAt - Date.now()) / 1000);
      const halfwaySec = Math.round(totalMs / 2000);
      const key = `${view.round}`;

      if (remainingSec <= 30 && remainingSec > 20 && !remindersRef.current.has(`${key}:30`)) {
        remindersRef.current.add(`${key}:30`);
        audio.speak([{ text: deckRef.current.pick('day30', DAY_LAST_30_LINES) }]);
      } else if (
        totalMs >= 180_000 &&
        remainingSec <= 60 &&
        remainingSec > 50 &&
        !remindersRef.current.has(`${key}:60`)
      ) {
        remindersRef.current.add(`${key}:60`);
        audio.speak([{ text: deckRef.current.pick('day60', DAY_LAST_MINUTE_LINES) }]);
      } else if (
        totalMs >= 240_000 &&
        remainingSec <= halfwaySec &&
        remainingSec > halfwaySec - 10 &&
        !remindersRef.current.has(`${key}:half`)
      ) {
        remindersRef.current.add(`${key}:half`);
        audio.speak([{ text: deckRef.current.pick('dayHalf', DAY_HALFWAY_LINES) }]);
      }
    }, 1_000);

    return () => window.clearInterval(id);
  }, [isHost, view, settings.enabled, settings.discussion]);

  return { subtitle, speaking, unlock, testVoice, replay, stop };
}
