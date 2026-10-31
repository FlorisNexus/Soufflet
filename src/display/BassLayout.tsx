/**
 * @file BassLayout.tsx
 * @description The left-hand Stradella grid, drawn in the instrument's own order so it
 * can be read without thinking: one line per bass column, Do in the middle (Fa just
 * above, Sol just below), and across each line the six buttons from the bellows outward
 * — counter-bass, bass, major, minor, 7th, diminished.
 *
 * WHY physical order: the hand learns "Sol7 is one button down and two rows out from
 * Do", not a list of names. The next buttons to play carry a badge (finger or order),
 * the button heard is lit, and columns the song doesn't use are dimmed.
 */

import {
  PHYSICAL_PITCH_CLASSES,
  chordName,
  counterBassPc,
  pcToName,
  type LeftKind,
} from '../constants/stradella'
import { decodeLeft } from '../songs/leftHand'

/** A button to play soon (index 0 = now). */
export type LeftCue = { kind: LeftKind; column: number; finger?: number }

type Props = {
  /** Free Play: pitch class heard in the bass — its whole line glows. */
  activePitchClass?: number | null
  /** Left-hand practice: code reported by the left-hand detector (bass pc or chord code). */
  activeCode?: number | null
  /** Next buttons to play, in order. */
  cues?: readonly LeftCue[]
  /** Badges show the finger (2, 3, 4) instead of the order. */
  showFingering?: boolean
  /** Columns used by the song; others are dimmed. */
  focusColumns?: readonly number[]
}

const KINDS: readonly LeftKind[] = ['counter', 'bass', 'maj', 'min', '7', 'dim']
const HEADERS = ['C-B', 'Basse', 'Maj', 'min', '7', 'dim']
const KIND_BG: Record<LeftKind, string> = {
  counter: 'rgba(255,255,255,0.08)',
  bass: 'rgba(255,255,255,0.14)',
  maj: 'rgba(245,158,11,0.14)',
  min: 'rgba(99,102,241,0.14)',
  '7': 'rgba(239,68,68,0.12)',
  dim: 'rgba(168,85,247,0.12)',
}
const KIND_ACTIVE: Record<LeftKind, string> = {
  counter: 'rgba(255,255,255,0.45)',
  bass: 'rgba(255,255,255,0.6)',
  maj: 'rgba(245,158,11,0.75)',
  min: 'rgba(99,102,241,0.75)',
  '7': 'rgba(239,68,68,0.7)',
  dim: 'rgba(168,85,247,0.7)',
}
const BADGE_FILL = ['#F59E0B', '#E5E7EB', '#6B7280']

function cellLabel(kind: LeftKind, pc: number): string {
  if (kind === 'counter') return pcToName(counterBassPc(pc))
  if (kind === 'bass') return pcToName(pc)
  return chordName(pc, kind)
}

/** Which cell the detector says is sounding. */
function activeCell(code: number | null | undefined): string | null {
  if (code == null) return null
  const d = decodeLeft(code)
  return d.kind === 'bass' ? `bass-${d.pc}` : `${d.quality}-${d.root}`
}

export default function BassLayout({ activePitchClass = null, activeCode = null, cues = [], showFingering = true, focusColumns }: Props) {
  const heard = activeCell(activeCode)
  const badges = new Map<string, { order: number; label: number }>()
  cues.forEach((c, order) => {
    const key = `${c.kind}-${c.column}`
    if (!badges.has(key)) badges.set(key, { order, label: showFingering && c.finger ? c.finger : order + 1 })
  })
  const target = cues[0] ? `${cues[0].kind}-${cues[0].column}` : null
  const focus = focusColumns ? new Set(focusColumns) : null

  return (
    <div className="flex flex-col items-center select-none" aria-label="Clavier main gauche (basses)">
      <div className="text-[9px] font-black uppercase tracking-widest mb-1 text-gray-600">Main gauche</div>
      <div className="flex text-[8px] font-black uppercase text-gray-500 mb-1" style={{ paddingLeft: 40 }}>
        {HEADERS.map((h, i) => (
          <div key={h} className="text-center" style={{ width: 36, marginLeft: i === 2 ? 6 : 0 }}>{h}</div>
        ))}
      </div>

      {PHYSICAL_PITCH_CLASSES.map(pc => {
        const lineActive = activePitchClass === pc
        const dimmed = focus !== null && !focus.has(pc)
        return (
          <div key={pc} className="flex items-center mb-0.5" style={{ opacity: dimmed ? 0.35 : 1 }}>
            <div
              className="text-right pr-1 text-[11px] font-black"
              style={{ width: 40, color: lineActive ? '#f59e0b' : pc === 0 ? '#e5e7eb' : '#6b7280' }}
              title={pc === 0 ? 'Do : le bouton de basse avec un repère (creux ou strass)' : undefined}
            >
              {pcToName(pc)}{pc === 0 && <span className="text-amber-400"> ●</span>}
            </div>
            {KINDS.map((kind, i) => {
              const key = `${kind}-${pc}`
              const isHeard = heard === key
              const badge = badges.get(key)
              const isTarget = target === key
              return (
                <div
                  key={kind}
                  data-testid={`stradella-${key}`}
                  data-state={isHeard ? 'active' : isTarget ? 'target' : badge ? 'cue' : 'idle'}
                  className="relative flex items-center justify-center rounded text-[9px] font-bold"
                  style={{
                    width: 34, height: 25, marginRight: 2, marginLeft: i === 2 ? 6 : 0,
                    background: isHeard || lineActive ? KIND_ACTIVE[kind] : KIND_BG[kind],
                    color: isHeard ? '#000' : lineActive ? '#fff' : '#9ca3af',
                    border: `${isTarget ? 2 : 1}px solid ${isTarget ? '#F59E0B' : 'rgba(255,255,255,0.06)'}`,
                    transition: 'background 0.12s',
                  }}
                >
                  {cellLabel(kind, pc)}
                  {badge && (
                    <span
                      data-testid={`left-badge-${badge.order + 1}`}
                      data-label={badge.label}
                      className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-black text-black"
                      style={{ background: BADGE_FILL[badge.order] ?? BADGE_FILL[2], border: '1.5px solid #0b0b14' }}
                    >
                      {badge.label}
                    </span>
                  )}
                </div>
              )
            })}
          </div>
        )
      })}
      <div className="mt-1 text-[9px] text-gray-600">← côté soufflet · rangées vers l'extérieur →</div>
    </div>
  )
}
