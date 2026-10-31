/**
 * @file PlayerOverlays.tsx
 * @description Full-screen and floating overlays of the Player: countdown, end-of-song
 * summary, and the short toast shown after each loop lap. Split out of Player.tsx to
 * keep the page focused on wiring.
 */

import { midiToFrenchNameWithOctave } from '../constants/notes'
import type { WeakNote } from '../practice/weakNotes'

/** Outcome of one pass (whole song or one loop lap). */
export type PassResult = {
  /** 0..1, or null when nothing was judged. */
  precision: number | null
  waitMode: boolean
  wrongNotes: number
  tempoBefore: number
  tempoAfter: number
  /** End of song only: the notes of this song that go wrong most often (all sessions). */
  weakNotes?: WeakNote[]
  /** Rhythm feedback sentences (early / late, notes let go too early). */
  rhythmLines?: string[]
}

const pct = (x: number) => `${Math.round(x * 100)} %`

function tempoLine(r: PassResult): string | null {
  if (r.tempoAfter > r.tempoBefore) return `Tempo ${pct(r.tempoBefore)} → ${pct(r.tempoAfter)} : on accélère !`
  if (r.tempoAfter < r.tempoBefore) return `Tempo ${pct(r.tempoBefore)} → ${pct(r.tempoAfter)} : on ralentit un peu.`
  return null
}

export function CountdownOverlay({ count }: { count: number }) {
  return (
    <div className="fixed inset-0 bg-black/90 flex items-center justify-center z-50 backdrop-blur-xl">
      <div className="relative">
        <span className="text-[12rem] font-black text-amber-500 animate-ping absolute inset-0 flex items-center justify-center opacity-20">{count}</span>
        <span className="text-[12rem] font-black text-white relative z-10">{count}</span>
      </div>
    </div>
  )
}

export function PassToast({ lap, result }: { lap: number; result: PassResult }) {
  const tempo = tempoLine(result)
  return (
    <div
      className="absolute top-4 left-1/2 -translate-x-1/2 z-30 pointer-events-none px-5 py-3 rounded-2xl text-center shadow-2xl border animate-in fade-in zoom-in duration-200"
      style={{ background: 'rgba(8,47,73,0.92)', borderColor: 'rgba(56,189,248,0.4)' }}
    >
      <div className="text-xs font-black uppercase tracking-widest text-sky-300">Tour {lap} terminé</div>
      <div className="text-2xl font-black text-white">{result.precision === null ? '—' : pct(result.precision)}</div>
      {result.rhythmLines?.[0] && <div className="text-xs font-bold text-white/80 max-w-xs">{result.rhythmLines[0]}</div>}
      {tempo && <div className="text-xs font-bold text-sky-200">{tempo}</div>}
    </div>
  )
}

type FinishedProps = {
  title: string
  result: PassResult
  onRetry: () => void
  onQuit: () => void
  /** Starts a targeted exercise on the weak notes. */
  onDrill?: () => void
}

function WeakNotesPanel({ notes, onDrill }: { notes: WeakNote[]; onDrill?: () => void }) {
  return (
    <div className="mt-6 mx-auto max-w-md rounded-2xl border px-5 py-4 text-left" style={{ borderColor: 'rgba(56,189,248,0.3)', background: 'rgba(8,47,73,0.5)' }}>
      <div className="text-xs font-black uppercase tracking-widest text-sky-300 mb-2">Tes notes à travailler</div>
      <ul className="flex flex-wrap gap-2 mb-3">
        {notes.map(n => (
          <li key={n.midi} className="px-2.5 py-1 rounded-lg bg-black/30 text-sm text-white">
            <b>{midiToFrenchNameWithOctave(n.midi)}</b>{' '}
            <span className="text-sky-200">{Math.round(n.rate * 100)} % d'erreurs</span>
          </li>
        ))}
      </ul>
      {onDrill && (
        <button
          onClick={onDrill}
          className="w-full py-2.5 rounded-xl font-black text-sm uppercase tracking-wide"
          style={{ background: 'linear-gradient(135deg, #38bdf8, #0284c7)', color: '#000' }}
        >
          🎯 S'entraîner sur ces notes
        </button>
      )}
    </div>
  )
}

export function FinishedOverlay({ title, result, onRetry, onQuit, onDrill }: FinishedProps) {
  const tempo = tempoLine(result)
  const score = result.precision === null ? '—' : pct(result.precision)
  return (
    <div className="fixed inset-0 bg-black/95 flex flex-col items-center justify-center z-50 gap-12 backdrop-blur-2xl p-6 text-center">
      <div className="animate-in fade-in slide-in-from-bottom-8 duration-700">
        <div className="text-8xl mb-6 scale-110">🎉</div>
        <h2 className="text-7xl font-black text-white tracking-tighter mb-4" style={{ fontFamily: "'Barlow Condensed', sans-serif" }}>
          BRAVO !
        </h2>
        <div className="h-1 w-24 bg-amber-500 mx-auto rounded-full mb-8" />
        <p className="text-gray-400 text-xl max-w-md mx-auto leading-relaxed">
          Tu as terminé <span className="text-white font-bold">{title}</span>
          {result.waitMode ? (
            <> : <span className="text-amber-500 font-black">{score}</span> des notes justes du premier coup
              ({result.wrongNotes} fausse{result.wrongNotes > 1 ? 's' : ''} note{result.wrongNotes > 1 ? 's' : ''}).</>
          ) : (
            <> avec une précision de <span className="text-amber-500 font-black">{score}</span>.</>
          )}
        </p>
        {result.rhythmLines && result.rhythmLines.length > 0 && (
          <div className="mt-4 mx-auto max-w-md text-sm text-gray-300 space-y-1" data-testid="rhythm-feedback">
            <div className="text-xs font-black uppercase tracking-widest text-amber-400">Rythme</div>
            {result.rhythmLines.map(line => <p key={line}>{line}</p>)}
          </div>
        )}
        {tempo && <p className="mt-3 text-sm font-bold text-green-400">{tempo}</p>}
        {result.waitMode && (
          <p className="mt-3 text-sm text-gray-500">Passe en mode ⏱ Tempo quand tu te sens prêt : c'est là que se gagnent les étoiles.</p>
        )}
        {result.weakNotes && result.weakNotes.length > 0 && <WeakNotesPanel notes={result.weakNotes} onDrill={onDrill} />}
      </div>
      <div className="flex flex-col sm:flex-row gap-4 w-full max-w-sm animate-in fade-in zoom-in duration-1000 delay-300">
        <button
          onClick={onRetry}
          className="flex-1 px-8 py-5 rounded-3xl font-black text-xl transition-all active:scale-95 shadow-2xl shadow-amber-500/30"
          style={{ background: 'linear-gradient(135deg, #f59e0b, #d97706)', color: '#000' }}
        >
          RÉESSAYER
        </button>
        <button
          onClick={onQuit}
          className="flex-1 px-8 py-5 rounded-3xl font-bold text-xl transition-all active:scale-95 border"
          style={{ background: 'rgba(255,255,255,0.04)', borderColor: 'rgba(255,255,255,0.1)', color: '#fff' }}
        >
          QUITTER
        </button>
      </div>
    </div>
  )
}
