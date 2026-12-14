import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import Progress from './Progress'
import { practiceLog } from '../store/practiceLog'

describe('Progress', () => {
  beforeEach(() => {
    localStorage.clear()
    practiceLog.reset()
  })

  it('invites to play when nothing is logged', () => {
    render(<Progress onBack={vi.fn()} />)
    expect(screen.getByText(/Joue un morceau jusqu'au bout/)).toBeInTheDocument()
  })

  it('shows one line per piece with its curves and rhythm tendency', () => {
    for (const [precision, tempo] of [[0.5, 0.6], [0.8, 0.65], [0.95, 0.7]]) {
      practiceLog.addPass({
        at: new Date().toISOString(), key: 'au-clair-de-la-lune', songId: 'au-clair-de-la-lune', hands: 'droite',
        waitMode: false, tempo, precision, rhythm: { medianOffsetMs: 120, onTime: 4, timed: 9, cutShort: 0 },
      })
    }
    practiceLog.addSeconds(600)
    render(<Progress onBack={vi.fn()} />)
    const row = screen.getByTestId('progress-au-clair-de-la-lune')
    expect(row.textContent).toContain('Au Clair de la Lune')
    expect(row.textContent).toContain('3 passages')
    expect(row.textContent).toContain('120 ms en retard')
    expect(row.textContent).toContain('précision 95 %')
    expect(row.querySelectorAll('svg polyline')).toHaveLength(2)
    expect(screen.getByText('Minutes au total').previousElementSibling?.textContent).toBe('10') // minutes in total
  })
})
