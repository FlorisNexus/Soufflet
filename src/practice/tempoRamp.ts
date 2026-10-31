// tempoRamp.ts — tempo bounds and the automatic tempo progression.
// WHY: learning a passage means playing it slowly and cleanly, then speeding up only
// once it is under control; doing that by hand is easy to forget or to rush.

export const TEMPO_MIN = 0.3
export const TEMPO_MAX = 1.2
export const TEMPO_STEP = 0.05
/** The automatic ramp stops at the song's real tempo; going faster stays manual. */
export const AUTO_TEMPO_CEILING = 1.0

const SPEED_UP_AT = 0.9
const SLOW_DOWN_BELOW = 0.6

function round2(x: number): number {
  return Math.round(x * 100) / 100
}

export function clampTempo(tempo: number): number {
  return round2(Math.min(TEMPO_MAX, Math.max(TEMPO_MIN, tempo)))
}

/** Next tempo after a pass played with the given precision (0..1). */
export function nextAutoTempo(current: number, precision: number): number {
  if (precision >= SPEED_UP_AT) {
    if (current >= AUTO_TEMPO_CEILING) return current
    return round2(Math.min(AUTO_TEMPO_CEILING, current + TEMPO_STEP))
  }
  if (precision < SLOW_DOWN_BELOW) return clampTempo(current - TEMPO_STEP)
  return current
}
