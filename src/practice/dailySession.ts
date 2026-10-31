// dailySession.ts — composes today's practice, the way a teacher would plan a lesson:
// warm up on something already known, work the next step, fix the notes that keep going
// wrong, and revise a mastered piece before it is forgotten. Pure: everything it needs
// (path progress, practice log, weak notes, today's date) is passed in.

import type { Song } from '../songs/schema'
import type { AccordionSystem } from '../constants/layouts'
import type { PathStep, StepStatus } from '../songs/path'
import type { Hands } from './hands'
import { buildDrill, DRILL_ID } from './drill'
import { dayKey, keysPlayedOn, lastPlayedDay, type PracticeLog } from '../store/practiceLog'

export type SessionItemKind = 'warmup' | 'step' | 'weak' | 'review'

export type SessionItem = {
  kind: SessionItemKind
  /** Heading shown in the list ("Échauffement"…). */
  title: string
  /** What to aim for, in one line. */
  goal: string
  song: Song
  label: string
  hands: Hands
  /** Progress key the item is checked against (a pass today under it = done). */
  key: string
  done: boolean
}

/** A mastered piece is revised once it has rested this many days. */
const REVIEW_AFTER_DAYS = 2

const DAY_MS = 86_400_000

function daysBetween(fromDay: string, today: Date): number {
  const [y, m, d] = fromDay.split('-').map(Number)
  return Math.round((new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime() - new Date(y, m - 1, d).getTime()) / DAY_MS)
}

type Input = {
  path: readonly PathStep[]
  statuses: readonly StepStatus[]
  log: PracticeLog
  /** Notes to drill, weakest first (MIDI). */
  weakMidis: readonly number[]
  system: AccordionSystem
  today: Date
}

export function buildDailySession({ path, statuses, log, weakMidis, system, today }: Input): SessionItem[] {
  const playedToday = keysPlayedOn(log, dayKey(today))
  const item = (kind: SessionItemKind, title: string, goal: string, step: PathStep): SessionItem => ({
    kind, title, goal, song: step.song, label: step.label, hands: step.hands, key: step.key, done: playedToday.has(step.key),
  })
  const items: SessionItem[] = []

  // The next step of the path — the heart of the session.
  const stepIndex = statuses.indexOf('recommended')
  const step = stepIndex === -1 ? null : path[stepIndex]

  // Warm-up: an exercise already mastered, a different one each day. A beginner has none
  // yet — warming up on the next (harder) exercise would make no sense, so the step opens.
  const mastered = path.filter((s, i) => s.isExercise && statuses[i] === 'done' && s.key !== step?.key)
  const dayNumber = Math.floor(new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime() / DAY_MS)
  const warmup = mastered.length > 0 ? mastered[dayNumber % mastered.length] : undefined
  if (warmup) items.push(item('warmup', 'Échauffement', 'Un passage tranquille, en mode ✋ Attends-moi.', warmup))

  if (step) items.push(item('step', 'Étape du jour', 'Jusqu\'à 4 étoiles en ⏱ Tempo — commence lentement, le tempo monte tout seul.', step))

  if (weakMidis.length > 0) {
    const drill = buildDrill(weakMidis.slice(0, 3), system)
    items.push({
      kind: 'weak', title: 'Tes notes difficiles', goal: 'Lentement : le bon bouton, du bon doigt.',
      song: drill, label: drill.title, hands: 'droite', key: DRILL_ID, done: playedToday.has(DRILL_ID),
    })
  }

  // Review: the mastered song that has rested longest (and at least REVIEW_AFTER_DAYS).
  const used = new Set(items.map(i => i.key))
  const review = path
    .map((s, i) => ({ s, i, last: lastPlayedDay(log, s.key) }))
    .filter(({ s, i }) => !s.isExercise && statuses[i] === 'done' && !used.has(s.key))
    .filter(({ last }) => last === null || daysBetween(last, today) >= REVIEW_AFTER_DAYS)
    .sort((a, b) => (a.last ?? '').localeCompare(b.last ?? ''))[0]
  if (review) items.push(item('review', 'Révision', 'Pour ne pas l\'oublier : un passage au tempo réel.', review.s))

  return items
}
