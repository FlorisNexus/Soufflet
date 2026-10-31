// Metronome.ts — a short click per beat. WHY filtered noise and not a beep: a noise burst
// has no pitch, so the microphone's pitch detector ignores it (a beep would be heard as a
// high note every beat). Own AudioContext, created on first click (after a user gesture).

const CLICK_S = 0.025
const BAND_HZ = 2500

export class Metronome {
  private ctx: AudioContext | null = null
  private noise: AudioBuffer | null = null

  click(): void {
    try {
      if (!this.ctx) {
        this.ctx = new AudioContext()
        const length = Math.floor(this.ctx.sampleRate * CLICK_S)
        this.noise = this.ctx.createBuffer(1, length, this.ctx.sampleRate)
        const data = this.noise.getChannelData(0)
        for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (length / 5))
      }
      const ctx = this.ctx
      if (ctx.state === 'suspended') void ctx.resume()
      const source = ctx.createBufferSource()
      source.buffer = this.noise
      const band = ctx.createBiquadFilter()
      band.type = 'bandpass'
      band.frequency.value = BAND_HZ
      band.Q.value = 1.5
      const gain = ctx.createGain()
      gain.gain.value = 0.6
      source.connect(band)
      band.connect(gain)
      gain.connect(ctx.destination)
      source.start()
    } catch {
      // Audio unavailable: no click.
    }
  }

  dispose(): void {
    void this.ctx?.close()
    this.ctx = null
  }
}
