/**
 * @file PitchDetector.ts
 * @description Real-time pitch detection using the pitchy library, smoothed by the
 * note stabilizer so a held note stays lit instead of blinking.
 */

import { PitchDetector as PitchyDetector } from 'pitchy'
import { frequencyToMidi } from '../constants/notes'
import { INITIAL_STABILIZER, TREBLE_STABILIZER, stabilize, type StabilizerConfig, type StabilizerState } from './noteStabilizer'

/**
 * Represents a detected musical note.
 */
export type DetectedNote = {
  /** The nearest MIDI note number */
  midiNote: number
  /** The fundamental frequency in Hz */
  frequency: number
  /** Detection clarity (0.0 to 1.0) */
  clarity: number
}

/**
 * Service class that performs pitch detection on an audio stream.
 * Processing occurs on the main thread using ScriptProcessorNode for simplicity.
 */
export class PitchDetector {
  private readonly bufferSize = 2048
  private detector: PitchyDetector<Float32Array>
  private processorNode: ScriptProcessorNode | null = null
  private onDetect: ((note: DetectedNote | null) => void) | null = null

  private readonly config: StabilizerConfig
  private stabilizer: StabilizerState = INITIAL_STABILIZER
  /** Last estimate that matched the steady note (its frequency feeds the cents readout). */
  private lastGood: DetectedNote | null = null

  /**
   * Initializes the Pitchy detector.
   * @param config - Stabilizer thresholds (defaults: right-hand accordion reeds).
   */
  constructor(config: StabilizerConfig = TREBLE_STABILIZER) {
    this.detector = PitchyDetector.forFloat32Array(this.bufferSize)
    this.config = config
  }

  /**
   * Attaches to an AudioContext source and starts pitch detection.
   * @param context - The current AudioContext.
   * @param source - The source node to analyze.
   * @param onDetect - Callback invoked with each detection result.
   */
  start(
    context: AudioContext,
    source: MediaStreamAudioSourceNode,
    onDetect: (note: DetectedNote | null) => void
  ): void {
    this.onDetect = onDetect

    // Starting twice must not leave a second processor running: each one would keep
    // calling onDetect, and the old Player restarted the detector on every session.
    this.processorNode?.disconnect()
    this.processorNode = context.createScriptProcessor(this.bufferSize, 1, 1)
    this.stabilizer = INITIAL_STABILIZER
    this.lastGood = null
    this.processorNode.onaudioprocess = (event) => {
      const buffer = event.inputBuffer.getChannelData(0)
      const [frequency, clarity] = this.detector.findPitch(buffer, context.sampleRate)
      const midi = frequency > 0 ? frequencyToMidi(frequency) : null
      const { state, note, fresh } = stabilize(
        this.stabilizer,
        { midi, clarity, rms: rootMeanSquare(buffer), nowMs: performance.now() },
        this.config,
      )
      this.stabilizer = state

      if (note === null) {
        this.lastGood = null
      } else if (fresh || this.lastGood?.midiNote !== note) {
        this.lastGood = { midiNote: note, frequency, clarity }
      }
      this.onDetect?.(this.lastGood)
    }

    source.connect(this.processorNode)
    this.processorNode.connect(context.destination)
  }

  /**
   * Stops processing and disconnects from the audio graph.
   */
  stop(): void {
    this.processorNode?.disconnect()
    this.processorNode = null
    this.onDetect = null
    this.stabilizer = INITIAL_STABILIZER
    this.lastGood = null
  }
}

function rootMeanSquare(buffer: Float32Array): number {
  let sum = 0
  for (let i = 0; i < buffer.length; i++) sum += buffer[i] * buffer[i]
  return Math.sqrt(sum / buffer.length)
}
