/**
 * @file FallingNotes.tsx
 * @description Canvas animation of notes falling toward the play line — display only.
 *
 * WHY 3 lanes: each lane is one principal row of the accordion, in the same left-to-right
 * order as the vertical keyboard beside it (rangée 3, 2, 1). The lane tells the eye which
 * column of the keyboard to look at; the numbered badges on the keyboard give the button.
 * WHY no callbacks: the renderer used to emit "note at line" events every frame, which
 * scored each note several times. Timing now lives in noteJudge / noteCrossings.
 */

import { useRef, useEffect } from 'react'
import type { Song } from '../songs/schema'
import { midiToColor, midiToFrenchName } from '../constants/notes'
import { getLayout, PRINCIPAL_ROW_COUNT, type AccordionSystem } from '../constants/layouts'
import type { Verdict } from '../practice/noteJudge'
import type { LeftEvent } from '../songs/leftHand'
import { drawLeftLane } from './leftLane'

type Props = {
  song: Song
  currentBeat: number
  system: AccordionSystem
  /** Per-note outcome (same order as song.notes); omitted in Listen mode. */
  verdicts?: readonly Verdict[]
  /** Index of the note the player is being waited on (wait mode), else -1. */
  waitingIndex?: number
  /** Suggested finger per note (same order as song.notes), shown on the label. */
  fingers?: readonly (number | null)[]
  /** Left-hand accompaniment: drawn in its own lane on the left when given. */
  left?: {
    events: readonly LeftEvent[]
    verdicts?: readonly Verdict[]
    showFingers?: boolean
    waitingIndex?: number
  }
  /** Draw the right-hand notes faintly (left-hand practice). */
  rightDimmed?: boolean
}

/** Width share of the left-hand lane when there is one. */
const LEFT_LANE_SHARE = 0.24

// Play line at 55% from top → 45% of the height shows notes that have passed.
const PLAY_LINE_RATIO = 0.55
const BEATS_VISIBLE = 5
const NOTE_CORNER_RADIUS = 10
const LANE_LABELS = ['Rangée 3', 'Rangée 2', 'Rangée 1']
const CIRCLED = ['', '①', '②', '③', '④', '⑤']

/** Lane index (0 = left) for a principal row: row 2 left, row 0 right, like the keyboard. */
function laneForRow(row: number): number {
  return PRINCIPAL_ROW_COUNT - 1 - row
}

export default function FallingNotes({ song, currentBeat, system, verdicts, waitingIndex = -1, fingers, left, rightDimmed = false }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const layout = getLayout(system)

  // Mutable refs — updated every render without restarting the RAF loop.
  const beatRef = useRef(currentBeat)
  const songRef = useRef(song)
  const layoutRef = useRef(layout)
  const verdictsRef = useRef(verdicts)
  const waitingRef = useRef(waitingIndex)
  const fingersRef = useRef(fingers)
  const leftRef = useRef(left)
  const dimRef = useRef(rightDimmed)

  useEffect(() => { beatRef.current = currentBeat }, [currentBeat])
  useEffect(() => { songRef.current = song }, [song])
  useEffect(() => { layoutRef.current = layout }, [layout])
  useEffect(() => { verdictsRef.current = verdicts }, [verdicts])
  useEffect(() => { waitingRef.current = waitingIndex }, [waitingIndex])
  useEffect(() => { fingersRef.current = fingers }, [fingers])
  useEffect(() => { leftRef.current = left }, [left])
  useEffect(() => { dimRef.current = rightDimmed }, [rightDimmed])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const dpr = window.devicePixelRatio || 1
    let cancelled = false

    function resize() {
      if (!canvas) return
      const r = canvas.getBoundingClientRect()
      canvas.width = Math.max(1, Math.floor(r.width * dpr))
      canvas.height = Math.max(1, Math.floor(r.height * dpr))
      ctx?.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    function draw(time: number) {
      if (cancelled || !canvas || !ctx) return
      if (document.hidden) { requestAnimationFrame(draw); return }

      const r = canvas.getBoundingClientRect()
      const W = r.width
      const H = r.height
      const playLineY = Math.round(H * PLAY_LINE_RATIO)
      const leftPart = leftRef.current
      const hasLeft = !!leftPart && leftPart.events.length > 0
      const x0 = hasLeft ? W * LEFT_LANE_SHARE : 0
      const laneW = (W - x0) / PRINCIPAL_ROW_COUNT
      const noteW = Math.min(150, laneW * 0.62)

      ctx.clearRect(0, 0, W, H)

      // Lanes: faint separators + labels at the bottom.
      ctx.strokeStyle = 'rgba(255,255,255,0.05)'
      ctx.lineWidth = 1
      for (let lane = hasLeft ? 0 : 1; lane < PRINCIPAL_ROW_COUNT; lane++) {
        ctx.beginPath(); ctx.moveTo(x0 + lane * laneW, 0); ctx.lineTo(x0 + lane * laneW, H); ctx.stroke()
      }
      ctx.fillStyle = 'rgba(255,255,255,0.18)'
      ctx.font = 'bold 11px system-ui'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'bottom'
      LANE_LABELS.forEach((label, lane) => ctx.fillText(label.toUpperCase(), x0 + (lane + 0.5) * laneW, H - 8))

      // Play line
      ctx.shadowBlur = 10
      ctx.shadowColor = '#F59E0B'
      ctx.strokeStyle = 'rgba(245,158,11,0.8)'
      ctx.lineWidth = 3
      ctx.beginPath(); ctx.moveTo(0, playLineY); ctx.lineTo(W, playLineY); ctx.stroke()
      ctx.shadowBlur = 0

      const beat = beatRef.current
      const notes = songRef.current.notes
      const lt = layoutRef.current
      const states = verdictsRef.current
      const waiting = waitingRef.current
      const beatPx = playLineY / BEATS_VISIBLE
      const maxBeatsBelow = (H - playLineY) / beatPx

      if (hasLeft && leftPart) {
        drawLeftLane(ctx, leftPart.events, beat, { x: 0, width: x0, playLineY, beatPx, height: H }, {
          verdicts: leftPart.verdicts,
          showFingers: leftPart.showFingers,
          waitingIndex: leftPart.waitingIndex,
          dimmed: false,
          time,
        })
      }

      notes.forEach((note, i) => {
        const bun = note.startBeat - beat // beats until the note reaches the line
        if (bun > BEATS_VISIBLE || bun < -(note.durationBeats + maxBeatsBelow)) return

        const pos = lt.get(note.midiNote)
        if (!pos) return

        const verdict = states?.[i] ?? 'pending'
        const noteH = Math.max(22, note.durationBeats * beatPx - 3)
        const noteY = playLineY - bun * beatPx - noteH
        const x = x0 + (laneForRow(pos.row) + 0.5) * laneW - noteW / 2
        const color = midiToColor(note.midiNote)

        ctx.globalAlpha = dimRef.current ? 0.22 : verdict === 'skipped' ? 0.22 : verdict === 'miss' ? 0.35 : 1
        if (i === waiting) {
          ctx.shadowBlur = 18 + 10 * Math.sin(time / 180)
          ctx.shadowColor = color
        }

        ctx.fillStyle = color
        ctx.beginPath()
        ctx.roundRect(x, noteY, noteW, noteH, NOTE_CORNER_RADIUS)
        ctx.fill()
        ctx.shadowBlur = 0

        ctx.strokeStyle = verdict === 'hit' ? '#4ade80' : verdict === 'miss' ? '#f87171' : 'rgba(255,255,255,0.3)'
        ctx.lineWidth = verdict === 'hit' || verdict === 'miss' ? 3 : 1
        ctx.stroke()

        const finger = fingersRef.current?.[i]
        const name = finger ? `${midiToFrenchName(note.midiNote)} ${CIRCLED[finger]}` : midiToFrenchName(note.midiNote)
        const label = verdict === 'hit' ? `✓ ${name}` : name
        ctx.fillStyle = '#000'
        ctx.font = `bold ${Math.min(18, Math.floor(noteH - 6))}px system-ui`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        // Label near the bottom edge — the part that reaches the line first.
        ctx.fillText(label, x + noteW / 2, noteY + noteH - Math.min(noteH / 2, 16))
        ctx.globalAlpha = 1
      })

      requestAnimationFrame(draw)
    }

    resize()
    window.addEventListener('resize', resize)
    requestAnimationFrame(draw)

    return () => {
      cancelled = true
      window.removeEventListener('resize', resize)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      className="w-full h-full bg-gray-950/50"
      aria-label="Notes en défilement"
    />
  )
}
