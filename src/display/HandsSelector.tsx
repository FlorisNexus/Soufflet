/**
 * @file HandsSelector.tsx
 * @description Which hand(s) to practise or hear: right only, left only, or both.
 * Shown only for songs that have a left-hand part.
 */

import type { Hands } from '../practice/hands'

const LABELS: Record<Hands, string> = { droite: 'Main droite', gauche: 'Main gauche', deux: 'Les deux' }

type Props = {
  value: Hands
  onChange: (hands: Hands) => void
  available: readonly Hands[]
}

export default function HandsSelector({ value, onChange, available }: Props) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[10px] font-black uppercase tracking-widest text-gray-600">Mains</span>
      <div className="flex rounded-xl p-0.5" style={{ background: 'rgba(255,255,255,0.04)' }}>
        {available.map(h => (
          <button
            key={h}
            onClick={() => onChange(h)}
            aria-pressed={value === h}
            className="px-3 py-1.5 rounded-lg text-xs font-bold transition-all active:scale-95"
            style={{ background: value === h ? 'rgba(56,189,248,0.16)' : 'transparent', color: value === h ? '#38bdf8' : '#6b7280' }}
          >
            {LABELS[h]}
          </button>
        ))}
      </div>
    </div>
  )
}
