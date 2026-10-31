/**
 * @file PathSection.tsx
 * @description Home-screen "Parcours": exercises and easy songs in teaching order, with
 * the next step to work on highlighted. Nothing is locked — the path recommends.
 */

import { PATH, pathStatuses, VALIDATED_STARS, type StepStatus } from '../songs/path'
import { progressStore } from '../store/progressStore'
import type { Song } from '../songs/schema'
import type { Hands } from '../practice/hands'

type Props = {
  onPlay: (song: Song, hands?: Hands) => void
  onListen: (song: Song) => void
}

const HANDS_CHIP: Record<Hands, string> = { droite: '', gauche: 'Main gauche', deux: 'Deux mains' }

const STATUS_STYLE: Record<StepStatus, { border: string; bg: string }> = {
  done: { border: 'rgba(74,222,128,0.25)', bg: 'rgba(74,222,128,0.05)' },
  recommended: { border: 'rgba(245,158,11,0.6)', bg: 'rgba(245,158,11,0.08)' },
  todo: { border: 'rgba(255,255,255,0.06)', bg: 'rgba(17,24,39,0.8)' },
}

function MiniStars({ stars }: { stars: number }) {
  return (
    <span className="text-xs tracking-tight" aria-label={`${stars} étoiles sur 5`}>
      {[1, 2, 3, 4, 5].map(i => (
        <span key={i} className={i <= stars ? 'text-amber-400' : 'text-gray-700'}>★</span>
      ))}
    </span>
  )
}

export default function PathSection({ onPlay, onListen }: Props) {
  const statuses = pathStatuses(PATH, key => progressStore.getBestStars(key))
  const doneCount = statuses.filter(s => s === 'done').length

  return (
    <section className="mb-12" aria-labelledby="parcours-title">
      <div className="flex items-end justify-between gap-4 mb-4 px-1">
        <div>
          <h2 id="parcours-title" className="text-2xl font-black text-white">🧭 Parcours</h2>
          <p className="text-sm text-gray-500">
            Des exercices courts avant les chansons. Une étape est validée à {VALIDATED_STARS} étoiles, en mode ⏱ Tempo.
          </p>
        </div>
        <span className="shrink-0 text-xs font-black uppercase tracking-widest text-gray-500">
          {doneCount} / {PATH.length}
        </span>
      </div>

      <ol className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {PATH.map((step, i) => {
          const status = statuses[i]
          const { song } = step
          const style = STATUS_STYLE[status]
          return (
            <li
              key={step.key}
              data-testid={`path-step-${step.key}`}
              data-status={status}
              className="rounded-3xl p-4 border flex gap-4 items-start"
              style={{ borderColor: style.border, background: style.bg }}
            >
              <span
                className="w-9 h-9 shrink-0 rounded-full flex items-center justify-center text-sm font-black"
                style={{
                  background: status === 'done' ? '#16a34a' : status === 'recommended' ? '#f59e0b' : 'rgba(255,255,255,0.06)',
                  color: status === 'todo' ? '#9ca3af' : '#000',
                }}
              >
                {status === 'done' ? '✓' : i + 1}
              </span>

              <div className="flex-1 min-w-0">
                {status === 'recommended' && (
                  <div className="text-[10px] font-black uppercase tracking-widest text-amber-400 mb-0.5">À travailler maintenant</div>
                )}
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-black text-white leading-tight">{step.label}</h3>
                  <span className="text-[10px] font-black uppercase tracking-widest text-gray-500 px-1.5 py-0.5 rounded bg-black/30">
                    {step.isExercise ? 'Exercice' : 'Chanson'} · {song.bpm} BPM
                  </span>
                  {HANDS_CHIP[step.hands] && (
                    <span className="text-[10px] font-black uppercase tracking-widest text-sky-300 px-1.5 py-0.5 rounded bg-sky-500/10">
                      {HANDS_CHIP[step.hands]}
                    </span>
                  )}
                </div>
                {song.tip && (
                  <p className={`text-xs text-gray-400 mt-1 ${status === 'recommended' ? '' : 'line-clamp-2'}`}>{song.tip}</p>
                )}
                <div className="mt-2 flex items-center gap-2">
                  <MiniStars stars={progressStore.getBestStars(step.key)} />
                  <div className="flex-1" />
                  <button
                    onClick={() => onListen(song)}
                    className="px-2.5 py-1.5 rounded-xl text-[11px] font-black uppercase tracking-wide border"
                    style={{ background: 'rgba(99,102,241,0.08)', borderColor: 'rgba(99,102,241,0.25)', color: '#818cf8' }}
                  >
                    👂 Écouter
                  </button>
                  <button
                    onClick={() => onPlay(song, step.hands)}
                    aria-label={`Jouer ${step.label}`}
                    className="px-3 py-1.5 rounded-xl text-[11px] font-black uppercase tracking-wide"
                    style={{ background: 'linear-gradient(135deg, #f59e0b, #d97706)', color: '#000' }}
                  >
                    ▶ Jouer
                  </button>
                </div>
              </div>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
