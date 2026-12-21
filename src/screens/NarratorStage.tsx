import { Shell } from '../components/Shell';
import { Timer } from '../components/Timer';
import { PlayerList } from '../components/PlayerList';
import { LogFeed } from '../components/LogFeed';
import { EventRibbon } from '../components/EventRibbon';
import type { Session } from '../hooks/useGame';
import type { NarratorController } from '../hooks/useNarrator';

interface NarratorStageProps {
  session: Session;
  narrator: NarratorController;
  muted: boolean;
  onToggleMute: () => void;
}

const PHASE_COPY: Record<string, { eyebrow: string; title: string; hint: string }> = {
  reveal: {
    eyebrow: 'Dealing roles',
    title: 'Check your phones',
    hint: 'Everyone holds their wax seal to see their secret role.',
  },
  event: {
    eyebrow: 'Round twist',
    title: 'Table event',
    hint: 'A special rule is active this round.',
  },
  night: {
    eyebrow: 'Night falls',
    title: 'Eyes closed',
    hint: 'Traitors are making their choice in silence.',
  },
  morning: {
    eyebrow: 'Dawn breaks',
    title: 'Open your eyes',
    hint: 'Listen to the morning news.',
  },
  day: {
    eyebrow: 'Daylight',
    title: 'Talk it out',
    hint: 'Argue, defend, and catch the liars.',
  },
  vote: {
    eyebrow: 'Judgement',
    title: 'Cast your votes',
    hint: 'Waiting for everyone alive to lock in their vote.',
  },
  verdict: {
    eyebrow: 'The verdict',
    title: 'The table has spoken',
    hint: 'Next round starts shortly.',
  },
  gameover: {
    eyebrow: 'Game over',
    title: 'The masks come off',
    hint: 'All roles revealed on every phone.',
  },
};

/**
 * Dedicated Table Speaker dashboard for a spare laptop or tablet connected
 * to a Bluetooth speaker. Shows only public information — zero secrets ever.
 */
export function NarratorStage({
  session,
  narrator,
  muted,
  onToggleMute,
}: NarratorStageProps) {
  const view = session.view;
  if (!view) return null;

  const copy = PHASE_COPY[view.phase] ?? PHASE_COPY.day!;
  const votedCount = view.players.filter((p) => p.alive && p.hasVoted).length;
  const readyCount = view.players.filter((p) => p.ready).length;

  let primaryActionLabel = 'Next phase';
  if (view.phase === 'day') {
    primaryActionLabel = view.daySilent ? 'End silence early' : 'Call the vote';
  } else if (view.phase === 'vote') {
    primaryActionLabel = 'End voting now';
  } else if (view.phase === 'gameover') {
    primaryActionLabel = 'Play again';
  } else if (view.phase === 'night') {
    primaryActionLabel = 'Wake the table early';
  }

  return (
    <Shell eyebrow={`Room ${session.roomCode} · Round ${view.round}`} title={copy.title}>
      <EventRibbon event={view.activeEvent} />

      <div className="flex flex-col gap-6">
        {/* Big live narrator subtitle stage */}
        <div className="panel border-gold/35 p-6 text-center">
          <p className="eyebrow flex items-center justify-center gap-2">
            <span aria-hidden>{muted ? '🔇' : narrator.speaking ? '🎙️' : '🔊'}</span>
            {copy.eyebrow}
          </p>
          <p className="mt-4 min-h-[3.5rem] text-xl leading-relaxed text-parchment">
            {narrator.subtitle ?? copy.hint}
          </p>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              className="btn !w-auto !px-4 !py-2 text-xs"
              onClick={narrator.replay}
            >
              ↺ Replay line
            </button>
            <button
              type="button"
              className="btn btn-ghost !w-auto !px-4 !py-2 text-xs"
              onClick={onToggleMute}
            >
              {muted ? 'Unmute speaker' : 'Mute speaker'}
            </button>
          </div>
        </div>

        {/* Countdown timer & live progress */}
        <div className="flex flex-col items-center gap-3">
          {view.phaseEndsAt !== null && (
            <Timer
              endsAt={view.phaseEndsAt}
              serverNow={view.serverNow}
              label={
                view.phase === 'vote'
                  ? 'Voting closes in'
                  : view.phase === 'day'
                    ? view.daySilent
                      ? 'Silence ends in'
                      : 'Vote opens in'
                    : 'Next step in'
              }
              urgent={view.activeEvent === 'fastVote' && view.phase === 'vote'}
            />
          )}

          {view.phase === 'vote' && (
            <p className="text-xs uppercase tracking-[0.26em] text-gold">
              {votedCount} of {view.aliveCount} voted
              {view.phaseEndsAt === null ? ' · waiting for all' : ''}
            </p>
          )}

          {view.phase === 'reveal' && (
            <p className="text-xs uppercase tracking-[0.26em] text-gold">
              {readyCount} of {view.players.length} ready
            </p>
          )}
        </div>

        {/* Morning highlight */}
        {view.phase === 'morning' && view.morning && (
          <div className="panel-inset border-blood/40 p-5 text-center">
            {view.morning.victimName ? (
              <p className="display text-2xl text-blood">
                {view.morning.victimName} was eliminated
              </p>
            ) : view.morning.shieldHeld ? (
              <p className="display text-xl text-verdant">A shield held — nobody died</p>
            ) : (
              <p className="display text-xl text-parchment">Nobody died tonight</p>
            )}
          </div>
        )}

        {/* Verdict highlight */}
        {view.phase === 'verdict' && view.lastVote && (
          <div className="panel-inset border-gold/30 p-5 text-center">
            {view.lastVote.eliminatedNames.length > 0 ? (
              <div className="flex flex-col gap-2">
                {view.lastVote.eliminatedNames.map((name, i) => {
                  const role = view.lastVote?.eliminatedRoles[i];
                  return (
                    <p key={name + i} className="display text-xl text-parchment">
                      {name} —{' '}
                      <span
                        className={
                          role === 'traitor'
                            ? 'text-blood'
                            : role === 'innocent'
                              ? 'text-verdant'
                              : 'text-gold'
                        }
                      >
                        {role === null ? 'role hidden' : role}
                      </span>
                    </p>
                  );
                })}
              </div>
            ) : (
              <p className="display text-xl text-ash">
                {view.lastVote.tied
                  ? 'Vote tied — nobody out'
                  : view.lastVote.skipWon
                    ? 'Table spared everyone'
                    : 'No votes cast'}
              </p>
            )}
          </div>
        )}

        {/* Game over full table reveal */}
        {view.phase === 'gameover' && view.finalReveal && (
          <div className="panel p-5">
            <p className="eyebrow mb-3 text-center">
              {view.winner === 'innocent' ? 'Innocents win' : 'Traitors win'}
            </p>
            <div className="flex flex-col gap-2">
              {view.finalReveal.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded border border-white/5 px-3 py-2 text-sm"
                >
                  <span className={p.alive ? 'text-parchment' : 'text-ash line-through'}>
                    {p.name}
                  </span>
                  <span
                    className={`uppercase tracking-widest text-[0.68rem] ${
                      p.role === 'traitor' ? 'text-blood' : 'text-verdant'
                    }`}
                  >
                    {p.role}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Anonymous letter public card */}
        {view.anonMessage && view.phase === 'day' && (
          <div className="panel border-gold/40 p-5 text-center">
            <p className="eyebrow">Anonymous letter</p>
            <p className="mt-2 text-lg text-parchment">&ldquo;{view.anonMessage}&rdquo;</p>
          </div>
        )}

        {/* Public player roster (never shows roles/items) */}
        {view.phase !== 'gameover' && (
          <div>
            <p className="eyebrow mb-2">At the table ({view.aliveCount} alive)</p>
            <PlayerList
              players={view.players}
              badge={(p) =>
                !p.alive ? (
                  <span className="text-[0.64rem] uppercase tracking-widest text-slate">out</span>
                ) : view.phase === 'vote' && p.hasVoted ? (
                  <span className="text-[0.64rem] uppercase tracking-widest text-gold">voted</span>
                ) : view.phase === 'reveal' && p.ready ? (
                  <span className="text-[0.64rem] uppercase tracking-widest text-verdant">ready</span>
                ) : null
              }
            />
          </div>
        )}

        <LogFeed entries={view.log} />
      </div>

      <div className="mt-6 flex flex-col gap-3">
        <button
          type="button"
          className="btn btn-primary"
          onClick={() =>
            session.send({ t: view.phase === 'gameover' ? 'rematch' : 'advance' })
          }
        >
          {primaryActionLabel}
        </button>
        <button type="button" className="btn btn-ghost" onClick={session.leave}>
          Close room
        </button>
      </div>
    </Shell>
  );
}
