import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import PathSection from './PathSection'
import { PATH } from '../songs/path'
import { progressStore } from '../store/progressStore'

describe('PathSection', () => {
  beforeEach(() => {
    localStorage.clear()
    progressStore.reset()
  })

  it('lists every step and recommends the first one on a fresh start', () => {
    const { container } = render(<PathSection onPlay={vi.fn()} onListen={vi.fn()} />)
    expect(container.querySelectorAll('li')).toHaveLength(PATH.length)
    expect(container.querySelector('[data-status="recommended"]')?.getAttribute('data-testid'))
      .toBe(`path-step-${PATH[0].key}`)
    expect(screen.getByText('À travailler maintenant')).toBeInTheDocument()
  })

  it('moves the recommendation once a step has 4 stars', () => {
    progressStore.recordPlay(PATH[0].key, 4)
    const { container } = render(<PathSection onPlay={vi.fn()} onListen={vi.fn()} />)
    expect(container.querySelector(`[data-testid="path-step-${PATH[0].key}"]`)?.getAttribute('data-status')).toBe('done')
    expect(container.querySelector('[data-status="recommended"]')?.getAttribute('data-testid'))
      .toBe(`path-step-${PATH[1].key}`)
  })

  it('plays the chosen step', () => {
    const onPlay = vi.fn()
    render(<PathSection onPlay={onPlay} onListen={vi.fn()} />)
    fireEvent.click(screen.getByLabelText(`Jouer ${PATH[0].label}`))
    expect(onPlay).toHaveBeenCalledWith(PATH[0].song, 'droite')
  })

  it('the two-hands Ode step opens the Player with both hands, tracked apart', () => {
    const onPlay = vi.fn()
    render(<PathSection onPlay={onPlay} onListen={vi.fn()} />)
    fireEvent.click(screen.getByLabelText('Jouer Ode à la Joie — deux mains'))
    expect(onPlay).toHaveBeenCalledWith(expect.objectContaining({ id: 'ode-a-la-joie' }), 'deux')
    expect(PATH.find(s => s.label === 'Ode à la Joie — deux mains')!.key).toBe('ode-a-la-joie@deux')
  })
})
