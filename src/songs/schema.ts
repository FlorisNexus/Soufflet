/**
 * @file schema.ts
 * @description TypeScript types for song data.
 * Intentionally avoids music-theory terminology (solfège) to keep it simple.
 */

import type { ChordQuality } from '../constants/stradella'

/**
 * Represents a single note within a song.
 */
export type SongNote = {
  /** MIDI standard note number: 60 = Do4 (middle C), 69 = La4 (440 Hz) */
  midiNote: number
  /** Position in the song, measured in beats from the start (0-based) */
  startBeat: number
  /** How long the note lasts, measured in beats (e.g., 0.5 = half beat, 1.0 = one beat) */
  durationBeats: number
}

/**
 * Represents a full song definition.
 */
export type Song = {
  /** Unique identifier for the song */
  id: string
  /** Human-readable title */
  title: string
  /** Beats per minute — controls the scroll speed of falling notes */
  bpm: number
  /** Array of notes that make up the song */
  notes: SongNote[]
  /** Coaching sentence shown in the learning path (exercises only, French) */
  tip?: string
  /** Left-hand harmony: which chord when (generates the bass + chord accompaniment) */
  chords?: ChordSpan[]
  /** How the left hand plays the chords (default: polka — bass, chord, bass, chord) */
  leftPattern?: LeftPattern
}

/** One chord of the harmony, held from startBeat for durationBeats. */
export type ChordSpan = {
  startBeat: number
  durationBeats: number
  /** Pitch class of the chord's root (0 = Do … 11 = Si) */
  root: number
  quality: ChordQuality
}

/**
 * polka: bass on beats 1 and 3, chord on 2 and 4 · polka-alternee: same, the second
 * bass is the fifth (the button just below) · valse: bass then two chords (3 beats).
 */
export type LeftPattern = 'polka' | 'polka-alternee' | 'valse'
