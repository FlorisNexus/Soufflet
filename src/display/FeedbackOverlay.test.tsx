import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import FeedbackOverlay from './FeedbackOverlay'

describe('FeedbackOverlay', () => {
  it('renders nothing when result is null', () => {
    const { container } = render(<FeedbackOverlay result={null} />)
    expect(container.firstChild).toBeNull()
  })

  it('renders a checkmark when result is correct', () => {
    render(<FeedbackOverlay result="correct" />)
    expect(screen.getByText('✓')).toBeInTheDocument()
  })

  it('renders an X and expected name when result is wrong', () => {
    render(<FeedbackOverlay result="wrong" expectedName="Do" />)
    expect(screen.getByText(/✗/)).toBeInTheDocument()
    expect(screen.getByText(/Do/)).toBeInTheDocument()
  })
  it('shows the wrong note heard next to the expected one', () => {
    render(<FeedbackOverlay result="wrong" expectedName="Do 4" playedName="Ré 4" />)
    expect(screen.getByText('Joué')).toBeInTheDocument()
    expect(screen.getByText('Ré 4')).toBeInTheDocument()
    expect(screen.getByText('Do 4')).toBeInTheDocument()
  })
})
