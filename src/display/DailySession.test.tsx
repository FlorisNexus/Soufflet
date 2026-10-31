import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import DailySession from './DailySession'
import { practiceLog } from '../store/practiceLog'
import { progressStore } from '../store/progressStore'
import { noteStatsStore } from '../store/noteStats'
import { PATH } from '../songs/path'

describe('DailySession', () => {
  beforeEach(() => {
    localStorage.clear()
    practiceLog.reset()
    progressStore.reset()
    noteStatsStore.reset()
  })

  it('a first visit proposes the first step, nothing done yet', () => {
    const { container } = render(<DailySession system="C" onPlay={vi.fn()} onProgress={vi.fn()} />)
    expect(container.querySelector('[data-testid="session-step"]')).not.toBeNull()
    expect(screen.getByText('0 / 1 fait')).toBeInTheDocument()
    expect(screen.getByTestId('practice-stats').textContent).toBe('0 min cette semaine')
  })

  it('ticks the step once it was played today and shows the streak', () => {
    practiceLog.addSeconds(300)
    practiceLog.addPass({ at: new Date().toISOString(), key: PATH[0].key, songId: PATH[0].song.id, hands: 'droite', waitMode: true, tempo: 1, precision: 1 })
    const { container } = render(<DailySession system="C" onPlay={vi.fn()} onProgress={vi.fn()} />)
    expect(container.querySelector('[data-testid="session-step"]')!.getAttribute('data-done')).toBe('true')
    expect(screen.getByTestId('practice-stats').textContent).toBe("🔥 1 jour d'affilée · 5 min cette semaine")
  })

  it('plays an item with its hand mode', () => {
    const onPlay = vi.fn()
    render(<DailySession system="C" onPlay={onPlay} onProgress={vi.fn()} />)
    fireEvent.click(screen.getByLabelText(`Jouer ${PATH[0].label}`))
    expect(onPlay).toHaveBeenCalledWith(PATH[0].song, PATH[0].hands)
  })
})
