import { useCallback, useEffect, useMemo, useState } from 'react';
import { useHost } from './useHost';
import { useClient } from './useClient';
import { useWakeLock } from './useWakeLock';
import { useNarrator } from './useNarrator';
import type { NarratorController } from './useNarrator';
import { codeFromLocation, normaliseCode } from '../net/peer';
import { clearSeat, loadName, saveName } from '../lib/storage';
import { cleanName } from '../lib/sanitize';
import type { ClientMessage } from '../net/protocol';
import type { PlayerView } from '../game/views';
import {
  discussionChoiceToMs,
  loadNarratorSettings,
  saveNarratorSettings,
  voteChoiceToMs,
  type NarratorSettings,
} from '../narrator/types';

export type Mode = 'home' | 'host' | 'join';

const NIGHT_SUSPENSE_MS = 4_000;

export interface Session {
  mode: Mode;
  name: string;
  setName: (name: string) => void;
  roomCode: string;
  view: PlayerView | null;
  /** 'connecting' | 'live' | 'reconnecting' | 'error' | 'closed' */
  status: 'idle' | 'connecting' | 'live' | 'reconnecting' | 'error' | 'closed';
  error: string | null;
  connectStep: string | null;
  isHost: boolean;
  /** True when the host device sits out as a dedicated Table Speaker / Narrator. */
  tableMode: boolean;
  startHosting: () => void;
  startTableHost: () => void;
  joinRoom: (code: string) => void;
  leave: () => void;
  send: (message: ClientMessage) => void;
  /** A code picked up from the QR link, if the player arrived that way. */
  invitedCode: string | null;
  narratorSettings: NarratorSettings;
  updateNarratorSettings: (patch: Partial<NarratorSettings>) => void;
  narrator: NarratorController;
}

export function useGame(): Session {
  const [mode, setMode] = useState<Mode>('home');
  const [tableMode, setTableMode] = useState(false);
  const [name, setNameState] = useState<string>(() => loadName());
  const [joinCode, setJoinCode] = useState('');
  const [invitedCode, setInvitedCode] = useState<string | null>(() => codeFromLocation());
  const [narratorSettings, setNarratorSettings] = useState<NarratorSettings>(() =>
    loadNarratorSettings(),
  );

  const initialConfig = useMemo(
    () => ({
      discussionMs: discussionChoiceToMs(narratorSettings.discussion),
      voteMs: voteChoiceToMs(narratorSettings.vote),
      nightSuspenseMs: narratorSettings.enabled ? NIGHT_SUSPENSE_MS : 0,
    }),
    // Only used when creating a new room.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mode],
  );

  const host = useHost(name, mode === 'host', !tableMode, initialConfig);
  const client = useClient(joinCode, name, mode === 'join');
  const narrator = useNarrator(mode === 'host' ? host.view : null, narratorSettings, mode === 'host');

  useWakeLock(mode !== 'home');

  useEffect(() => {
    const onHashChange = (): void => setInvitedCode(codeFromLocation());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const setName = useCallback((next: string) => {
    const cleaned = cleanName(next);
    setNameState(cleaned);
    saveName(cleaned);
  }, []);

  const updateNarratorSettings = useCallback(
    (patch: Partial<NarratorSettings>) => {
      setNarratorSettings((prev) => {
        const next = { ...prev, ...patch };
        saveNarratorSettings(next);
        if (mode === 'host') {
          host.send({
            t: 'setConfig',
            config: {
              discussionMs: discussionChoiceToMs(next.discussion),
              voteMs: voteChoiceToMs(next.vote),
              nightSuspenseMs: next.enabled ? NIGHT_SUSPENSE_MS : 0,
            },
          });
        }
        return next;
      });
    },
    [mode, host],
  );

  const startHosting = useCallback(() => {
    narrator.unlock();
    setTableMode(false);
    setMode('host');
  }, [narrator]);

  const startTableHost = useCallback(() => {
    narrator.unlock();
    setTableMode(true);
    setMode('host');
  }, [narrator]);

  const joinRoom = useCallback((code: string) => {
    const normalised = normaliseCode(code);
    if (normalised.length !== 4) return;
    setTableMode(false);
    setJoinCode(normalised);
    setMode('join');
  }, []);

  const leave = useCallback(() => {
    narrator.stop();
    setMode('home');
    setTableMode(false);
    setJoinCode('');
    clearSeat();
    if (window.location.hash) {
      history.replaceState(null, '', window.location.pathname + window.location.search);
      setInvitedCode(null);
    }
  }, [narrator]);

  return useMemo<Session>(() => {
    if (mode === 'host') {
      return {
        mode,
        name,
        setName,
        roomCode: host.roomCode,
        view: host.view,
        status:
          host.status === 'live'
            ? 'live'
            : host.status === 'error'
              ? 'error'
              : host.status === 'opening'
                ? 'connecting'
                : 'idle',
        error: host.error,
        connectStep: null,
        isHost: true,
        tableMode,
        startHosting,
        startTableHost,
        joinRoom,
        leave,
        send: host.send,
        invitedCode,
        narratorSettings,
        updateNarratorSettings,
        narrator,
      };
    }

    if (mode === 'join') {
      return {
        mode,
        name,
        setName,
        roomCode: joinCode,
        view: client.view,
        status: client.status,
        error: client.error,
        connectStep: client.step,
        isHost: false,
        tableMode: false,
        startHosting,
        startTableHost,
        joinRoom,
        leave,
        send: client.send,
        invitedCode,
        narratorSettings,
        updateNarratorSettings,
        narrator,
      };
    }

    return {
      mode,
      name,
      setName,
      roomCode: '',
      view: null,
      status: 'idle',
      error: null,
      connectStep: null,
      isHost: false,
      tableMode: false,
      startHosting,
      startTableHost,
      joinRoom,
      leave,
      send: () => undefined,
      invitedCode,
      narratorSettings,
      updateNarratorSettings,
      narrator,
    };
  }, [
    mode,
    name,
    setName,
    host,
    client,
    joinCode,
    tableMode,
    startHosting,
    startTableHost,
    joinRoom,
    leave,
    invitedCode,
    narratorSettings,
    updateNarratorSettings,
    narrator,
  ]);
}
