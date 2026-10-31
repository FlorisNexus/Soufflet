import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import BassLayout from './BassLayout'
import { chordCode } from '../songs/leftHand'

const lineNames = (container: HTMLElement) =>
  [...container.querySelectorAll('[data-testid^="stradella-bass-"]')].map(el => el.textContent)

describe('BassLayout', () => {
  it('draws the columns in the instrument order: Fa just above Do, Sol just below', () => {
    const { container } = render(<BassLayout />)
    const names = lineNames(container)
    const doIndex = names.indexOf('Do')
    expect(names[doIndex - 1]).toBe('Fa')
    expect(names[doIndex + 1]).toBe('Sol')
    expect(names).toHaveLength(12)
  })

  it('names every button of a line: counter-bass (major third), bass, chords', () => {
    render(<BassLayout />)
    expect(screen.getByTestId('stradella-counter-0').textContent).toBe('Mi')
    expect(screen.getByTestId('stradella-maj-0').textContent).toBe('Do')
    expect(screen.getByTestId('stradella-7-7').textContent).toBe('Sol7')
    expect(screen.getByTestId('stradella-min-9').textContent).toBe('Lam')
  })

  it('badges the next buttons with the finger, and rings only the first one', () => {
    const { container } = render(
      <BassLayout cues={[{ kind: 'bass', column: 0, finger: 3 }, { kind: 'maj', column: 0, finger: 2 }]} />,
    )
    expect(screen.getByTestId('left-badge-1').getAttribute('data-label')).toBe('3')
    expect(screen.getByTestId('left-badge-2').getAttribute('data-label')).toBe('2')
    expect(container.querySelectorAll('[data-state="target"]')).toHaveLength(1)
  })

  it('lights the button the detector hears', () => {
    render(<BassLayout activeCode={chordCode(7, '7')} />)
    expect(screen.getByTestId('stradella-7-7').getAttribute('data-state')).toBe('active')
  })
})
