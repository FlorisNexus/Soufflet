// LeftHandDetector.ts — listens to the microphone and reports what the left hand plays:
// a bass (pitch class 0–11) or a chord (chord code), smoothed by the note stabilizer.
// Runs its own AudioContext (like BassPitchDetector) so it can be started only when the
// left hand is practised, without touching the right-hand pipeline.

import { PitchDetector as PitchyDetector } from 'pitchy'
import { frequencyToMidi } from '../constants/notes'
import { classifyLeft, spectrumBands } from './leftHandAnalysis'
import { INITIAL_STABILIZER, stabilize, type StabilizerConfig, type StabilizerState } from './noteStabilizer'

const FFT_SIZE = 16384     // ~2.9 Hz bins: separates semitones down to the chord band
const BUFFER_SIZE = 4096   // one decision every ~85 ms — the left hand is slow
const LOWPASS_HZ = 180     // bass pitch is estimated on the low reeds only

/** Codes are 0–59; chords are slower to speak and ring shorter than melody notes. */
export const LEFT_STABILIZER: StabilizerConfig = {
  startClarity: 0.6,
  holdClarity: 0.45,
  confirmFrames: 2,
  silenceRms: 0.004,
  releaseRatio: 0.15,
  holdoffMs: 180,
  maxHoldMs: 500,
  minMidi: 0,
  maxMidi: 59,
}

export class LeftHandDetector {
  private ctx: AudioContext | null = null
  private processor: ScriptProcessorNode | null = null
  private pitchy = PitchyDetector.forFloat32Array(BUFFER_SIZE)
  private state: StabilizerState = INITIAL_STABILIZER

  start(stream: MediaStream, onCode: (code: number | null) => void): void {
    this.stop()
    try {
      const ctx = new AudioContext()
      this.ctx = ctx
      const source = ctx.createMediaStreamSource(stream)
      const analyser = ctx.createAnalyser()
      analyser.fftSize = FFT_SIZE
      analyser.smoothingTimeConstant = 0.2
      const lowpass = ctx.createBiquadFilter()
      lowpass.type = 'lowpass'
      lowpass.frequency.value = LOWPASS_HZ
      const db = new Float32Array(analyser.frequencyBinCount)
      const raw = new Float32Array(BUFFER_SIZE)

      this.processor = ctx.createScriptProcessor(BUFFER_SIZE, 1, 1)
      this.processor.onaudioprocess = (e) => {
        const low = e.inputBuffer.getChannelData(0)
        const [freq, clarity] = this.pitchy.findPitch(low, ctx.sampleRate)
        analyser.getFloatFrequencyData(db)
        analyser.getFloatTimeDomainData(raw)
        let sum = 0
        for (let i = 0; i < raw.length; i++) sum += raw[i] * raw[i]
        const cls = classifyLeft(spectrumBands(db, ctx.sampleRate, FFT_SIZE), {
          pc: freq > 0 ? ((frequencyToMidi(freq) % 12) + 12) % 12 : null,
          clarity,
        })
        const r = stabilize(this.state, { midi: cls.code, clarity: cls.confidence, rms: Math.sqrt(sum / raw.length), nowMs: performance.now() }, LEFT_STABILIZER)
        this.state = r.state
        onCode(r.note)
      }

      source.connect(analyser)
      source.connect(lowpass)
      lowpass.connect(this.processor)
      this.processor.connect(ctx.destination)
      if (ctx.state === 'suspended') void ctx.resume()
    } catch {
      // Audio unavailable — the left hand simply isn't detected.
    }
  }

  stop(): void {
    this.processor?.disconnect()
    this.processor = null
    void this.ctx?.close()
    this.ctx = null
    this.state = INITIAL_STABILIZER
  }
}
