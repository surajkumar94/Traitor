import { useCallback, useEffect, useRef, useState } from 'react';
import type Peer from 'peerjs';
import type { DataConnection } from 'peerjs';
import { joinRoom } from '../net/peer';
import { isHostMessage } from '../net/protocol';
import type { ClientMessage, HostMessage } from '../net/protocol';
import type { PlayerView } from '../game/views';
import { seatFor } from '../lib/storage';

export type ClientStatus = 'connecting' | 'live' | 'reconnecting' | 'error' | 'closed';

export interface ClientSession {
  status: ClientStatus;
  error: string | null;
  step: string | null;
  view: PlayerView | null;
  send: (message: ClientMessage) => void;
}

const MAX_ATTEMPTS = 3;
const RETRY_MS = 1_500;

/**
 * Connects a phone to the host. Identity comes from localStorage, so a refresh
 * or a dropped connection returns the player to the same seat rather than
 * spawning a duplicate.
 */
export function useClient(roomCode: string, displayName: string, enabled: boolean): ClientSession {
  const [status, setStatus] = useState<ClientStatus>('connecting');
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<string | null>(null);
  const [view, setView] = useState<PlayerView | null>(null);

  const peerRef = useRef<Peer | null>(null);
  const connRef = useRef<DataConnection | null>(null);
  const nameRef = useRef(displayName);
  nameRef.current = displayName;

  useEffect(() => {
    if (!enabled || !roomCode) return;

    let disposed = false;
    let attempt = 0;
    let retryTimer: number | undefined;
    let hasConnected = false;
    let retryScheduled = false;

    const teardown = (): void => {
      connRef.current?.close();
      connRef.current = null;
      peerRef.current?.destroy();
      peerRef.current = null;
    };

    const attach = (peer: Peer, connection: DataConnection): void => {
      peerRef.current = peer;
      connRef.current = connection;
      retryScheduled = false;

      const seat = seatFor(roomCode);
      const hello: ClientMessage = {
        t: 'hello',
        playerId: seat.playerId,
        secret: seat.secret,
        name: nameRef.current,
      };
      try {
        connection.send(hello);
      } catch {
        scheduleRetry();
        return;
      }

      connection.on('data', (raw) => {
        if (disposed || !isHostMessage(raw)) return;
        const message = raw as HostMessage;
        switch (message.t) {
          case 'welcome':
            attempt = 0;
            hasConnected = true;
            setStatus('live');
            setError(null);
            break;
          case 'view':
            hasConnected = true;
            setStatus('live');
            setView(message.view);
            break;
          case 'reject':
            setStatus('error');
            setError(message.message);
            attempt = MAX_ATTEMPTS;
            break;
          case 'closed':
            setStatus('closed');
            attempt = MAX_ATTEMPTS;
            break;
        }
      });

      connection.on('close', () => {
        if (disposed) return;
        connRef.current = null;
        scheduleRetry();
      });

      connection.on('error', () => {
        if (disposed) return;
        scheduleRetry();
      });
    };

    const scheduleRetry = (): void => {
      if (disposed || retryScheduled) return;
      if (attempt >= MAX_ATTEMPTS) {
        setStatus((current) => (current === 'error' || current === 'closed' ? current : 'error'));
        setError((current) =>
          current ??
          (hasConnected
            ? 'Lost contact with the host. Ask them to re-share the code.'
            : 'Could not connect to the host. Make sure both devices are on the same Wi-Fi (or hotspot) and try again.'),
        );
        return;
      }
      retryScheduled = true;
      setStatus(hasConnected ? 'reconnecting' : 'connecting');
      teardown();
      retryTimer = window.setTimeout(() => {
        retryScheduled = false;
        connect();
      }, RETRY_MS);
    };

    const connect = (): void => {
      if (disposed) return;
      attempt += 1;
      const prefix = attempt > 1 ? `Attempt ${attempt}/${MAX_ATTEMPTS}: ` : '';
      joinRoom(roomCode, (msg) => {
        if (!disposed) setStep(`${prefix}${msg}`);
      })
        .then(({ peer, connection }) => {
          if (disposed) {
            peer.destroy();
            return;
          }
          attach(peer, connection);
        })
        .catch((err: Error & { fatal?: boolean }) => {
          if (disposed) return;
          if (err.fatal || attempt >= MAX_ATTEMPTS) {
            attempt = MAX_ATTEMPTS;
            setStatus('error');
            setError(
              err.fatal
                ? err.message
                : `${err.message} Put all phones and the host on the same Wi-Fi or hotspot.`,
            );
            return;
          }
          scheduleRetry();
        });
    };

    setStatus('connecting');
    setError(null);
    setStep('Connecting to lobby server...');
    connect();

    return () => {
      disposed = true;
      if (retryTimer !== undefined) window.clearTimeout(retryTimer);
      teardown();
    };
  }, [roomCode, enabled]);

  const send = useCallback((message: ClientMessage) => {
    const conn = connRef.current;
    if (!conn?.open) return;
    try {
      conn.send(message);
    } catch {
      // Drop it; the close handler will start a reconnect.
    }
  }, []);

  useEffect(() => {
    if (status !== 'live') return;
    if (view?.you && view.you.name !== displayName && displayName.length > 0) {
      send({ t: 'rename', name: displayName });
    }
  }, [displayName, status, view?.you, send]);

  return { status, error, step, view, send };
}
