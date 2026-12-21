import type { NarratorController } from '../hooks/useNarrator';

interface NarratorBarProps {
  narrator: NarratorController;
  muted: boolean;
  onToggleMute: () => void;
}

/**
 * Compact, role-blind narrator strip shown only on the host device.
 * Identical whether the host is innocent or traitor.
 */
export function NarratorBar({ narrator, muted, onToggleMute }: NarratorBarProps) {
  return (
    <div className="panel-inset fixed inset-x-3 bottom-3 z-20 mx-auto flex max-w-md items-center gap-2 border-gold/25 px-3 py-2 backdrop-blur-md">
      <span className="text-sm" aria-hidden>
        {muted ? '🔇' : narrator.speaking ? '🎙️' : '🔊'}
      </span>
      <p className="min-w-0 flex-1 truncate text-xs text-ash">
        {narrator.subtitle ?? 'Narrator ready'}
      </p>
      <button
        type="button"
        className="rounded px-2 py-1 text-[0.65rem] uppercase tracking-widest text-gold hover:bg-gold/10"
        onClick={narrator.replay}
        title="Replay last line"
      >
        Replay
      </button>
      <button
        type="button"
        className="rounded px-2 py-1 text-[0.65rem] uppercase tracking-widest text-parchment hover:bg-parchment/10"
        onClick={onToggleMute}
      >
        {muted ? 'Unmute' : 'Mute'}
      </button>
    </div>
  );
}
