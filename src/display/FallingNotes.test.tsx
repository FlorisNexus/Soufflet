import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import FallingNotes from './FallingNotes'
import { SONGS } from '../songs/songLoader'
import type { Verdict } from '../practice/noteJudge'

describe('FallingNotes', () => {
  it('renders a canvas element', () => {
    const { container } = render(<FallingNotes song={SONGS[0]} currentBeat={0} system="C" />)
    expect(container.querySelector('canvas')).not.toBeNull()
  })

  it('accepts verdicts and a waiting note without crashing', () => {
    const verdicts: Verdict[] = SONGS[0].notes.map((_, i) => (i === 0 ? 'hit' : 'pending'))
    const { container } = render(
      <FallingNotes song={SONGS[0]} currentBeat={1} system="C" verdicts={verdicts} waitingIndex={1} />,
    )
    expect(container.querySelector('canvas')).not.toBeNull()
  })
})
