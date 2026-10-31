/**
 * @file PracticeBar.tsx
 * @description Practice controls of the Player: mode (Tempo / Attends-moi), tempo with
 * automatic progression, and the A-B loop button. Presentational only — the Player owns
 * the state, so the same controls can drive the clock, the judge and the stores.
 */

import type { ReactNode } from 'react'

type LoopState = 'off' | 'draft' | 'on'

type Props = {
  waitMode: boolean
  onWaitModeChange: (waitMode: boolean) => void
  tempo: number
  onTempoStep: (direction: -1 | 1) => void
  autoTempo: boolean
  onAutoTempoChange: (autoTempo: boolean) => void
  showFingering: boolean
  onShowFingeringChange: (showFingering: boolean) => void
  metronome: boolean
  onMetronomeChange: (metronome: boolean) => void
  loopState: LoopState
  laps: number
  onLoopClick: () => void
  onLoopClear: () => void
}

const LABEL = 'text-[10px] font-black uppercase tracking-widest text-gray-600'
const MONO = { fontFamily: "'JetBrains Mono', monospace" }

function Segment({ active, onClick, children, title }: {
  active: boolean
  onClick: () => void
  children: ReactNode
  title: string
}) {
  return (
    <button
      onClick={onClick}
      title={title}
      aria-pressed={active}
      className="px-3 py-1.5 rounded-lg text-xs font-bold transition-all active:scale-95"
      style={{
        background: active ? 'rgba(245,158,11,0.18)' : 'transparent',
        color: active ? '#f59e0b' : '#6b7280',
      }}
    >
      {children}
    </button>
  )
}

export default function PracticeBar({
  waitMode, onWaitModeChange,
  tempo, onTempoStep, autoTempo, onAutoTempoChange,
  showFingering, onShowFingeringChange,
  metronome, onMetronomeChange,
  loopState, laps, onLoopClick, onLoopClear,
}: Props) {
  const loopLabel = loopState === 'off' ? '⟲ Boucle : poser A' : loopState === 'draft' ? '⟲ Poser B (fin)' : `⟲ Boucle · tour ${laps + 1}`

  return (
    <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
      <div className="flex flex-col gap-1">
        <span className={LABEL}>Mode</span>
        <div className="flex rounded-xl p-0.5" style={{ background: 'rgba(255,255,255,0.04)' }}>
          <Segment active={!waitMode} onClick={() => onWaitModeChange(false)} title="Le morceau avance à son rythme">
            ⏱ Tempo
          </Segment>
          <Segment active={waitMode} onClick={() => onWaitModeChange(true)} title="Le morceau attend que tu joues la bonne note">
            ✋ Attends-moi
          </Segment>
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <span className={LABEL}>Tempo</span>
        <div className="flex items-center gap-2">
          <button
            onClick={() => onTempoStep(-1)}
            aria-label="Ralentir"
            className="w-7 h-7 flex items-center justify-center rounded-lg text-sm font-bold"
            style={{ background: 'rgba(255,255,255,0.06)', color: '#9ca3af' }}
          >−</button>
          <span className="text-sm font-black w-10 text-center" style={{ ...MONO, color: '#f59e0b' }}>
            {Math.round(tempo * 100)}%
          </span>
          <button
            onClick={() => onTempoStep(1)}
            aria-label="Accélérer"
            className="w-7 h-7 flex items-center justify-center rounded-lg text-sm font-bold"
            style={{ background: 'rgba(255,255,255,0.06)', color: '#9ca3af' }}
          >+</button>
          <button
            onClick={() => onAutoTempoChange(!autoTempo)}
            aria-pressed={autoTempo}
            title="Après chaque passage : +5 % si ≥ 90 % de réussite, −5 % sous 60 %"
            className="px-2 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider border"
            style={{
              borderColor: autoTempo ? 'rgba(74,222,128,0.4)' : 'rgba(255,255,255,0.08)',
              color: autoTempo ? '#4ade80' : '#6b7280',
              background: autoTempo ? 'rgba(74,222,128,0.08)' : 'transparent',
            }}
          >
            Auto
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-1">
        <span className={LABEL}>Clavier</span>
        <button
          onClick={() => onShowFingeringChange(!showFingering)}
          aria-pressed={showFingering}
          title="Chiffres sur le clavier : le doigt conseillé (2 index … 5 auriculaire) ou l'ordre des notes (1, 2, 3)"
          className="px-3 py-1.5 rounded-lg text-xs font-bold border transition-all active:scale-95"
          style={{
            borderColor: showFingering ? 'rgba(245,158,11,0.4)' : 'rgba(255,255,255,0.08)',
            color: showFingering ? '#f59e0b' : '#9ca3af',
            background: showFingering ? 'rgba(245,158,11,0.08)' : 'transparent',
          }}
        >
          {showFingering ? '✋ Doigtés' : '1-2-3 Ordre'}
        </button>
      </div>

      <div className="flex flex-col gap-1">
        <span className={LABEL}>Battue</span>
        <button
          onClick={() => onMetronomeChange(!metronome)}
          aria-pressed={metronome}
          title="Un clic à chaque temps, au tempo choisi"
          className="px-3 py-1.5 rounded-lg text-xs font-bold border transition-all active:scale-95"
          style={{
            borderColor: metronome ? 'rgba(245,158,11,0.4)' : 'rgba(255,255,255,0.08)',
            color: metronome ? '#f59e0b' : '#9ca3af',
            background: metronome ? 'rgba(245,158,11,0.08)' : 'transparent',
          }}
        >
          {metronome ? '🔔 Métronome' : '🔕 Métronome'}
        </button>
      </div>

      <div className="flex flex-col gap-1">
        <span className={LABEL}>Passage</span>
        <div className="flex items-center gap-1">
          <button
            onClick={onLoopClick}
            className="px-3 py-1.5 rounded-lg text-xs font-bold border transition-all active:scale-95"
            style={{
              borderColor: loopState === 'off' ? 'rgba(255,255,255,0.08)' : 'rgba(56,189,248,0.5)',
              color: loopState === 'off' ? '#9ca3af' : '#38bdf8',
              background: loopState === 'off' ? 'transparent' : 'rgba(56,189,248,0.08)',
            }}
          >
            {loopLabel}
          </button>
          {loopState !== 'off' && (
            <button
              onClick={onLoopClear}
              aria-label="Supprimer la boucle"
              className="w-7 h-7 flex items-center justify-center rounded-lg text-sm"
              style={{ color: '#6b7280' }}
            >×</button>
          )}
        </div>
      </div>
    </div>
  )
}
