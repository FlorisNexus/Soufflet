// leftLane.ts — draws the left-hand lane of the falling-notes canvas: one block per
// bass / chord button, coloured by kind (basses grey, major orange, minor indigo, 7th
// red, diminished violet), labelled with the button name and the suggested finger.

import type { LeftEvent } from '../songs/leftHand'
import type { Verdict } from '../practice/noteJudge'
import { chordName, counterBassPc, pcToName, type LeftKind } from '../constants/stradella'

const KIND_COLOR: Record<LeftKind, string> = {
  counter: '#cbd5e1',
  bass: '#94a3b8',
  maj: '#f59e0b',
  min: '#818cf8',
  '7': '#f87171',
  dim: '#c084fc',
}
const CIRCLED = ['', '①', '②', '③', '④', '⑤']

/** Name of a left-hand button: the bass note, or the chord ("Sol7"). */
export function buttonLabel(kind: LeftKind, column: number): string {
  if (kind === 'bass') return pcToName(column)
  if (kind === 'counter') return pcToName(counterBassPc(column))
  return chordName(column, kind)
}

/** Unambiguous name for instructions: "la basse Do", "l'accord Do", "la contre-basse Mi". */
export function buttonInstruction(kind: LeftKind, column: number): string {
  if (kind === 'bass') return `la basse ${buttonLabel(kind, column)}`
  if (kind === 'counter') return `la contre-basse ${buttonLabel(kind, column)}`
  return `l'accord ${buttonLabel(kind, column)}`
}

export function leftLabel(e: LeftEvent): string {
  return buttonLabel(e.kind, e.column)
}

type LaneGeometry = { x: number; width: number; playLineY: number; beatPx: number; height: number }

export function drawLeftLane(
  ctx: CanvasRenderingContext2D,
  events: readonly LeftEvent[],
  beat: number,
  g: LaneGeometry,
  opts: { verdicts?: readonly Verdict[]; showFingers?: boolean; dimmed?: boolean; waitingIndex?: number; time: number },
): void {
  ctx.fillStyle = 'rgba(255,255,255,0.18)'
  ctx.font = 'bold 11px system-ui'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'bottom'
  ctx.fillText('MAIN GAUCHE', g.x + g.width / 2, g.height - 8)

  const blockW = Math.min(110, g.width * 0.72)
  const maxBelow = (g.height - g.playLineY) / g.beatPx
  events.forEach((e, i) => {
    const bun = e.startBeat - beat
    if (bun > g.playLineY / g.beatPx || bun < -(e.durationBeats + maxBelow)) return
    const verdict = opts.verdicts?.[i] ?? 'pending'
    const h = Math.max(20, e.durationBeats * g.beatPx - 3)
    const y = g.playLineY - bun * g.beatPx - h
    const w = e.kind === 'bass' || e.kind === 'counter' ? blockW * 0.8 : blockW
    const x = g.x + (g.width - w) / 2

    ctx.globalAlpha = opts.dimmed ? 0.25 : verdict === 'skipped' ? 0.22 : verdict === 'miss' ? 0.35 : 1
    if (i === opts.waitingIndex) {
      ctx.shadowBlur = 18 + 10 * Math.sin(opts.time / 180)
      ctx.shadowColor = KIND_COLOR[e.kind]
    }
    ctx.fillStyle = KIND_COLOR[e.kind]
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, 8)
    ctx.fill()
    ctx.shadowBlur = 0
    ctx.strokeStyle = verdict === 'hit' ? '#4ade80' : verdict === 'miss' ? '#f87171' : 'rgba(255,255,255,0.3)'
    ctx.lineWidth = verdict === 'hit' || verdict === 'miss' ? 3 : 1
    ctx.stroke()

    const name = opts.showFingers ? `${leftLabel(e)} ${CIRCLED[e.finger]}` : leftLabel(e)
    ctx.fillStyle = '#000'
    ctx.font = `bold ${Math.min(15, Math.floor(h - 6))}px system-ui`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(verdict === 'hit' ? `✓ ${name}` : name, x + w / 2, y + h - Math.min(h / 2, 13))
    ctx.globalAlpha = 1
  })
}
