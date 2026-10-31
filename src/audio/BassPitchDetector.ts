/**
 * @file BassPitchDetector.ts
 * @description Detects the fundamental bass note from a microphone stream by
 * running a separate AudioContext with a low-pass filter, isolating accordion
 * bass-reed frequencies (roughly 40–200 Hz) from the higher right-hand notes.
 *
 * WHY a separate AudioContext: the right-hand PitchDetector uses the existing
 * context from MicrophoneManager. Creating an independent context here lets us
 * apply a different filter chain without touching the main pipeline.
 *
 * Detection range: MIDI 24–55 (C1–G3). Bass notes on a standard Stradella
 * accordion fall roughly in this range. We detect pitch class (0–11) and let
 * the caller look up the Stradella column.
 */

import { PitchDetector as PitchyDetector } from 'pitchy'
import { frequencyToMidi } from '../constants/notes'
import { BASS_STABILIZER, INITIAL_STABILIZER, stabilize, type StabilizerState } from './noteStabilizer'

export type BasssNote = {
  midiNote: number
  pitchClass: number
  frequency: number
  clarity: number
}

const LOWPASS_CUTOFF_HZ = 180   // attenuates right-hand notes while passing bass reeds
const LOWPASS_Q = 2.5           // slightly steeper rolloff
const BUFFER_SIZE = 4096        // larger buffer → better low-frequency resolution
// Clarity thresholds, accepted range (C1–G3) and hold times: see BASS_STABILIZER.

export class BassPitchDetector {
  private ctx: AudioContext | null = null
  private processor: ScriptProcessorNode | null = null
  private detector = PitchyDetector.forFloat32Array(BUFFER_SIZE)
  private onDetect: ((note: BasssNote | null) => void) | null = null

  private stabilizer: StabilizerState = INITIAL_STABILIZER
  private lastGood: BasssNote | null = null

  start(stream: MediaStream, onDetect: (note: BasssNote | null) => void): void {
    this.stop()
    this.onDetect = onDetect

    try {
      this.ctx = new AudioContext()
      const source = this.ctx.createMediaStreamSource(stream)

      const filter = this.ctx.createBiquadFilter()
      filter.type = 'lowpass'
      filter.frequency.value = LOWPASS_CUTOFF_HZ
      filter.Q.value = LOWPASS_Q

      this.processor = this.ctx.createScriptProcessor(BUFFER_SIZE, 1, 1)
      this.processor.onaudioprocess = (e) => {
        const buffer = e.inputBuffer.getChannelData(0)
        const [freq, clarity] = this.detector.findPitch(buffer, this.ctx!.sampleRate)
        let sum = 0
        for (let k = 0; k < buffer.length; k++) sum += buffer[k] * buffer[k]
        const { state, note, fresh } = stabilize(
          this.stabilizer,
          { midi: freq > 0 ? frequencyToMidi(freq) : null, clarity, rms: Math.sqrt(sum / buffer.length), nowMs: performance.now() },
          BASS_STABILIZER,
        )
        this.stabilizer = state
        if (note === null) this.lastGood = null
        else if (fresh || this.lastGood?.midiNote !== note) this.lastGood = { midiNote: note, pitchClass: note % 12, frequency: freq, clarity }
        this.onDetect?.(this.lastGood)
      }

      source.connect(filter)
      filter.connect(this.processor)
      this.processor.connect(this.ctx.destination)

      if (this.ctx.state === 'suspended') void this.ctx.resume()
    } catch {
      // Audio unavailable — fail silently
    }
  }

  stop(): void {
    this.processor?.disconnect()
    this.processor = null
    void this.ctx?.close()
    this.ctx = null
    this.stabilizer = INITIAL_STABILIZER
    this.lastGood = null
    this.onDetect = null
  }
}
