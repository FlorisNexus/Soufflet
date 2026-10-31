// leftHand.ts — turns a song's chord chart into the left-hand events to play: which
// Stradella button (column + row), when, with which finger. WHY generated: a chord chart
// is how accompaniment is written and taught ("Do for two bars, then Sol7"); the
// bass/chord alternation is a pattern applied on top, not something to type note by note.
//
// Each event also carries a `code`, the integer the left-hand detector reports for what
// that button sounds — so the same note judge can score the left hand:
//   bass / counter-bass → pitch class heard (0–11) · chord → 12 + 4 × root + quality.

import type { ChordSpan, LeftPattern, Song } from './schema'
import { CHORD_QUALITIES, LEFT_FINGER, type ChordQuality, type LeftKind } from '../constants/stradella'

export type LeftEvent = {
  startBeat: number
  durationBeats: number
  kind: LeftKind
  /** Pitch class of the button's column (the bass written on it). */
  column: number
  finger: 2 | 3 | 4
  /** What the detector reports when this button sounds. */
  code: number
}

/** Basses ring a little shorter than a beat, chords are short "pah"s. */
const BASS_BEATS = 0.75
const CHORD_BEATS = 0.5

export function chordCode(root: number, quality: ChordQuality): number {
  return 12 + root * 4 + CHORD_QUALITIES.indexOf(quality)
}

/** Inverse of the codes above, for display. */
export function decodeLeft(code: number): { kind: 'bass'; pc: number } | { kind: 'chord'; root: number; quality: ChordQuality } {
  if (code < 12) return { kind: 'bass', pc: code }
  const k = code - 12
  return { kind: 'chord', root: Math.floor(k / 4), quality: CHORD_QUALITIES[k % 4] }
}

function bassEvent(startBeat: number, column: number): LeftEvent {
  return { startBeat, durationBeats: BASS_BEATS, kind: 'bass', column, finger: LEFT_FINGER.bass, code: column }
}

function chordEvent(startBeat: number, span: ChordSpan): LeftEvent {
  return {
    startBeat,
    durationBeats: CHORD_BEATS,
    kind: span.quality,
    column: span.root,
    finger: LEFT_FINGER[span.quality],
    code: chordCode(span.root, span.quality),
  }
}

/** Left-hand events for a chord chart, in time order. Beats are counted from the song start. */
export function leftHandEvents(chords: readonly ChordSpan[] | undefined, pattern: LeftPattern = 'polka'): LeftEvent[] {
  if (!chords) return []
  const period = pattern === 'valse' ? 3 : 2
  const out: LeftEvent[] = []
  for (const span of chords) {
    let bassCount = 0
    const end = span.startBeat + span.durationBeats
    for (let beat = Math.ceil(span.startBeat - 1e-9) || 0; beat < end - 1e-9; beat++) {
      if (beat % period === 0) {
        // Alternating bass: every second bass of the chord is its fifth, one button lower.
        const column = pattern === 'polka-alternee' && bassCount % 2 === 1 ? (span.root + 7) % 12 : span.root
        out.push(bassEvent(beat, column))
        bassCount++
      } else {
        out.push(chordEvent(beat, span))
      }
    }
  }
  return out.sort((a, b) => a.startBeat - b.startBeat)
}

/** Events of a song (empty when it has no chord chart). */
export function songLeftEvents(song: Song): LeftEvent[] {
  return leftHandEvents(song.chords, song.leftPattern)
}

/** Last beat of a song, counting both hands. */
export function songEndBeat(song: Song): number {
  const right = song.notes.reduce((m, n) => Math.max(m, n.startBeat + n.durationBeats), 0)
  const left = (song.chords ?? []).reduce((m, c) => Math.max(m, c.startBeat + c.durationBeats), 0)
  return Math.max(right, left)
}
