/**
 * @file DailySession.tsx
 * @description Home-screen card: today's practice, composed from progress (warm-up,
 * next step, weak notes, review), ticked as passes are played, with the streak and the
 * minutes played this week — what a teacher's lesson plan gives a learner on their own.
 */

import { useState } from 'react'
import type { Song } from '../songs/schema'
import type { AccordionSystem } from '../constants/layouts'
import type { Hands } from '../practice/hands'
import { PATH, pathStatuses } from '../songs/path'
import { progressStore } from '../store/progressStore'
import { noteStatsStore } from '../store/noteStats'
import { minutesPerDay, practiceLog, streak } from '../store/practiceLog'
import { weakestNotes } from '../practice/weakNotes'
import { buildDailySession } from '../practice/dailySession'

type Props = {
  system: AccordionSystem
  onPlay: (song: Song, hands?: Hands) => void
  onProgress: () => void
}

const KIND_ICON = { warmup: '🔥', step: '🎯', weak: '🩹', review: '🔁' } as const

export default function DailySession({ system, onPlay, onProgress }: Props) {
  const [today] = useState(() => new Date())
  const log = practiceLog.get()
  const items = buildDailySession({
    path: PATH,
    statuses: pathStatuses(PATH, key => progressStore.getBestStars(key)),
    log,
    weakMidis: weakestNotes(noteStatsStore.getAll(), 3).map(w => w.midi),
    system,
    today,
  })
  const week = minutesPerDay(log, today, 7)
  const weekMinutes = week.reduce((s, d) => s + d.minutes, 0)
  const days = streak(log, today)
  const doneCount = items.filter(i => i.done).length

  return (
    <section className="mb-10 rounded-[2rem] border p-6" style={{ borderColor: 'rgba(56,189,248,0.25)', background: 'rgba(8,47,73,0.25)' }} aria-labelledby="seance-title">
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <h2 id="seance-title" className="text-2xl font-black text-white">🗓️ Ta séance du jour</h2>
        <span className="text-xs font-black uppercase tracking-widest text-sky-300">{doneCount} / {items.length} fait</span>
        <div className="flex-1" />
        <span className="text-xs font-bold text-gray-400" data-testid="practice-stats">
          {days > 0 ? `🔥 ${days} jour${days > 1 ? 's' : ''} d'affilée · ` : ''}{weekMinutes} min cette semaine
        </span>
        <button
          onClick={onProgress}
          className="px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-wide border text-sky-300"
          style={{ borderColor: 'rgba(56,189,248,0.35)' }}
        >
          📈 Mes progrès
        </button>
      </div>

      <ol className="space-y-2">
        {items.map(item => (
          <li
            key={item.kind}
            data-testid={`session-${item.kind}`}
            data-done={item.done}
            className="flex items-center gap-3 rounded-2xl px-4 py-3"
            style={{ background: item.done ? 'rgba(74,222,128,0.07)' : 'rgba(255,255,255,0.03)' }}
          >
            <span className="text-xl" aria-hidden>{item.done ? '✅' : KIND_ICON[item.kind]}</span>
            <div className="flex-1 min-w-0">
              <div className="text-[10px] font-black uppercase tracking-widest text-gray-500">{item.title}</div>
              <div className={`font-black truncate ${item.done ? 'text-gray-400 line-through' : 'text-white'}`}>{item.label}</div>
              <div className="text-xs text-gray-500">{item.goal}</div>
            </div>
            <button
              onClick={() => onPlay(item.song, item.hands)}
              aria-label={`Jouer ${item.label}`}
              className="px-3 py-1.5 rounded-xl text-[11px] font-black uppercase tracking-wide shrink-0"
              style={item.done
                ? { background: 'rgba(255,255,255,0.06)', color: '#9ca3af' }
                : { background: 'linear-gradient(135deg, #f59e0b, #d97706)', color: '#000' }}
            >
              {item.done ? 'Rejouer' : '▶ Jouer'}
            </button>
          </li>
        ))}
      </ol>
    </section>
  )
}
