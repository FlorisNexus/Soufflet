/**
 * @file Progress.tsx
 * @description « Mes progrès »: minutes played over the last two weeks, streak, and for
 * every piece practised a curve of precision and tempo across passes, with the latest
 * rhythm tendency. WHY: learning alone, seeing the curve go up is what keeps you going.
 */

import { useState } from 'react'
import { minutesPerDay, practiceLog, streak, type PassEntry } from '../store/practiceLog'
import { PATH } from '../songs/path'
import { getSongById } from '../songs/songLoader'
import { DRILL_ID } from '../practice/drill'
import { progressStore } from '../store/progressStore'

type Props = { onBack: () => void }

const HANDS_SUFFIX = { droite: '', gauche: ' — main gauche', deux: ' — deux mains' } as const

function titleOf(pass: PassEntry): string {
  if (pass.key === DRILL_ID) return 'Exercices ciblés'
  const step = PATH.find(s => s.key === pass.key)
  if (step) return step.label
  return `${getSongById(pass.songId)?.title ?? pass.songId}${HANDS_SUFFIX[pass.hands]}`
}

/** Tiny line chart of values in 0..max. */
function Sparkline({ values, max, color, label }: { values: number[]; max: number; color: string; label: string }) {
  const w = 140
  const h = 34
  const pts = values.map((v, i) => `${values.length === 1 ? w / 2 : (i / (values.length - 1)) * w},${h - (Math.min(v, max) / max) * (h - 4) - 2}`)
  return (
    <svg width={w} height={h} role="img" aria-label={label} className="shrink-0">
      <line x1="0" y1={h - 2} x2={w} y2={h - 2} stroke="rgba(255,255,255,0.08)" />
      <polyline points={pts.join(' ')} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" />
      {pts.length > 0 && <circle cx={pts[pts.length - 1].split(',')[0]} cy={pts[pts.length - 1].split(',')[1]} r="3" fill={color} />}
    </svg>
  )
}

function rhythmWord(pass: PassEntry | undefined): string {
  const r = pass?.rhythm
  if (!r || r.timed < 3 || r.medianOffsetMs === null) return '—'
  if (Math.abs(r.medianOffsetMs) <= 40) return 'en place'
  return r.medianOffsetMs > 0 ? `${Math.round(r.medianOffsetMs / 10) * 10} ms en retard` : `${Math.round(-r.medianOffsetMs / 10) * 10} ms en avance`
}

export default function Progress({ onBack }: Props) {
  const [today] = useState(() => new Date())
  const log = practiceLog.get()
  const days = minutesPerDay(log, today, 14)
  const maxMinutes = Math.max(10, ...days.map(d => d.minutes))
  const byKey = new Map<string, PassEntry[]>()
  for (const p of log.passes) byKey.set(p.key, [...(byKey.get(p.key) ?? []), p])
  const pieces = [...byKey.entries()].sort((a, b) => b[1][b[1].length - 1].at.localeCompare(a[1][a[1].length - 1].at))
  const totalMinutes = Math.round(Object.values(log.secondsByDay).reduce((s, x) => s + x, 0) / 60)

  return (
    <div className="min-h-screen bg-gray-950 text-white p-6">
      <div className="max-w-4xl mx-auto">
        <header className="flex items-center gap-3 mb-8">
          <button onClick={onBack} aria-label="Retour" className="w-9 h-9 rounded-xl border border-white/10 text-gray-400 hover:text-white">←</button>
          <h1 className="text-3xl font-black">📈 Mes progrès</h1>
        </header>

        <section className="grid grid-cols-3 gap-3 mb-8 text-center">
          {[
            ['Jours d\'affilée', String(streak(log, today))],
            ['Minutes au total', String(totalMinutes)],
            ['Passages joués', String(log.passes.length)],
          ].map(([label, value]) => (
            <div key={label} className="rounded-2xl bg-white/[0.03] border border-white/5 py-4">
              <div className="text-3xl font-black text-amber-400">{value}</div>
              <div className="text-[10px] font-black uppercase tracking-widest text-gray-500">{label}</div>
            </div>
          ))}
        </section>

        <section className="mb-10">
          <h2 className="text-sm font-black uppercase tracking-widest text-gray-500 mb-3">Minutes jouées — 14 derniers jours</h2>
          <div className="flex items-end gap-1.5 h-28" data-testid="minutes-chart">
            {days.map(d => (
              <div key={d.day} className="flex-1 flex flex-col items-center justify-end gap-1" title={`${d.day} : ${d.minutes} min`}>
                <div className="w-full rounded-t bg-sky-400/70" style={{ height: `${(d.minutes / maxMinutes) * 100}%`, minHeight: d.minutes > 0 ? 3 : 0 }} />
                <div className="text-[9px] text-gray-600">{d.day.slice(8)}</div>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className="text-sm font-black uppercase tracking-widest text-gray-500 mb-3">Par morceau</h2>
          {pieces.length === 0 && <p className="text-gray-500">Joue un morceau jusqu'au bout pour voir ta progression ici.</p>}
          <ul className="space-y-2">
            {pieces.map(([key, passes]) => {
              const recent = passes.slice(-12)
              const last = recent[recent.length - 1]
              return (
                <li key={key} data-testid={`progress-${key}`} className="flex flex-wrap items-center gap-4 rounded-2xl bg-white/[0.03] px-4 py-3">
                  <div className="flex-1 min-w-[10rem]">
                    <div className="font-black">{titleOf(last)}</div>
                    <div className="text-xs text-gray-500">
                      {passes.length} passage{passes.length > 1 ? 's' : ''} · {'★'.repeat(progressStore.getBestStars(key))}{'☆'.repeat(5 - progressStore.getBestStars(key))} · rythme : {rhythmWord(last)}
                    </div>
                  </div>
                  <div className="flex flex-col items-end">
                    <Sparkline values={recent.map(p => (p.precision ?? 0) * 100)} max={100} color="#f59e0b" label="Précision au fil des passages" />
                    <span className="text-[10px] text-gray-500">précision {last.precision === null ? '—' : `${Math.round(last.precision * 100)} %`}</span>
                  </div>
                  <div className="flex flex-col items-end">
                    <Sparkline values={recent.map(p => p.tempo * 100)} max={120} color="#38bdf8" label="Tempo au fil des passages" />
                    <span className="text-[10px] text-gray-500">tempo {Math.round(last.tempo * 100)} %</span>
                  </div>
                </li>
              )
            })}
          </ul>
        </section>
      </div>
    </div>
  )
}
