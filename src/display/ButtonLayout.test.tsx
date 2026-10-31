import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import ButtonLayout from './ButtonLayout'

describe('ButtonLayout', () => {
  it('renders an SVG element (vertical by default)', () => {
    const { container } = render(<ButtonLayout system="C" activeMidi={null} />)
    expect(container.querySelector('svg')).not.toBeNull()
  })

  it('renders 5 rows with alternating 17/18 buttons (= 87 circles)', () => {
    const { container } = render(<ButtonLayout system="C" activeMidi={null} />)
    expect(container.querySelectorAll('circle').length).toBe(17 + 18 + 17 + 18 + 17)
  })

  it('marks principal candidates as data-state="principal"', () => {
    // MIDI 60 = Do4. In C-system rangée 2 (row 1) col 5 produces it (principal).
    const { container } = render(<ButtonLayout system="C" activeMidi={60} />)
    const principal = container.querySelectorAll('[data-state="principal"]')
    expect(principal.length).toBeGreaterThanOrEqual(1)
  })

  it('marks duplicate candidates as data-state="duplicate"', () => {
    // MIDI 64 (Mi4) has principal on row 0 col 6 (rangée 1 pos 7) and a duplicate
    // on row 3 col 6 (rangée 4 pos 7, mechanically linked to rangée 1).
    const { container } = render(<ButtonLayout system="C" activeMidi={64} />)
    const duplicates = container.querySelectorAll('[data-state="duplicate"]')
    expect(duplicates.length).toBeGreaterThanOrEqual(1)
  })

  it('renders no highlight when activeMidi is null', () => {
    const { container } = render(<ButtonLayout system="C" activeMidi={null} />)
    expect(container.querySelectorAll('[data-state="principal"]').length).toBe(0)
    expect(container.querySelectorAll('[data-state="duplicate"]').length).toBe(0)
  })

  it('vertical SVG is taller than wide', () => {
    const { container } = render(<ButtonLayout system="C" activeMidi={null} orientation="vertical" />)
    const svg = container.querySelector('svg')!
    expect(Number(svg.getAttribute('height'))).toBeGreaterThan(Number(svg.getAttribute('width')))
  })

  it('horizontal SVG is wider than tall', () => {
    const { container } = render(<ButtonLayout system="C" activeMidi={null} orientation="horizontal" />)
    const svg = container.querySelector('svg')!
    expect(Number(svg.getAttribute('width'))).toBeGreaterThan(Number(svg.getAttribute('height')))
  })
  it('numbers the next notes on principal buttons only', () => {
    // Do4 (60) → rangée 2 pos 6 (principal) + rangée 5 duplicate; Ré4 (62) → rangée 3; Mi4 (64) → rangée 1 + rangée 4.
    const { getAllByTestId } = render(<ButtonLayout system="C" activeMidi={null} upcoming={[{ midi: 60 }, { midi: 62 }, { midi: 64 }]} />)
    expect(getAllByTestId('badge-1')).toHaveLength(1)
    expect(getAllByTestId('badge-2')).toHaveLength(1)
    expect(getAllByTestId('badge-3')).toHaveLength(1)
  })

  it('a repeated upcoming note keeps its earliest number', () => {
    const { queryAllByTestId } = render(<ButtonLayout system="C" activeMidi={null} upcoming={[{ midi: 60 }, { midi: 62 }, { midi: 60 }]} />)
    expect(queryAllByTestId('badge-1')).toHaveLength(1)
    expect(queryAllByTestId('badge-3')).toHaveLength(0)
  })

  it('the first upcoming note is the target', () => {
    const { container } = render(<ButtonLayout system="C" activeMidi={null} upcoming={[{ midi: 60 }]} />)
    expect(container.querySelectorAll('[data-state="target"]').length).toBeGreaterThanOrEqual(1)
  })

  it('fit mode scales with the container instead of fixed pixel size', () => {
    const { container } = render(<ButtonLayout system="C" activeMidi={null} fit />)
    const svg = container.querySelector('svg')!
    expect(svg.getAttribute('height')).toBeNull()
    expect(svg.style.height).toBe('100%')
  })
  it('with a suggested button and finger: the badge shows the finger, only that button is the target', () => {
    // Do4 suggested on rangée 5 (row 4, col 4 — the duplicate) with finger 3.
    const { container, getByTestId } = render(
      <ButtonLayout system="C" activeMidi={null} upcoming={[{ midi: 60, row: 4, col: 4, finger: 3 }]} />,
    )
    expect(getByTestId('badge-1').getAttribute('data-label')).toBe('3')
    expect(getByTestId('badge-1').closest('[data-testid^="button-"]')?.getAttribute('data-testid')).toBe('button-4-4')
    expect(container.querySelectorAll('[data-state="target"]')).toHaveLength(1)
  })
  it('the note being played is lit solid, without the pulse animation', () => {
    const { container } = render(<ButtonLayout system="C" activeMidi={60} />)
    const circle = container.querySelector('[data-state="principal"] circle')!
    expect(circle.getAttribute('class')).not.toContain('animate-pulse')
  })
})
