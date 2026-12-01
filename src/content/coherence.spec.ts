import { describe, expect, it, vi } from 'vitest'
import { checkAgents } from './coherence-agents.js'
import { checkSkills } from './coherence-skills.js'
import { checkContentCoherence } from './coherence.js'

vi.mock('./coherence-agents.js', () => ({ checkAgents: vi.fn() }))
vi.mock('./coherence-skills.js', () => ({ checkSkills: vi.fn() }))

describe('checkContentCoherence', () => {
  it('lists agent problems before skill problems, with both counts', () => {
    // Given
    vi.mocked(checkAgents).mockReturnValue({ problems: ['agent'], personas: 2 })
    vi.mocked(checkSkills).mockReturnValue({ problems: ['skill'], skills: 3 })

    // When
    const report = checkContentCoherence('/repo')

    // Then
    expect(report).toEqual({ problems: ['agent', 'skill'], personas: 2, skills: 3 })
    expect(checkAgents).toHaveBeenCalledWith('/repo')
    expect(checkSkills).toHaveBeenCalledWith('/repo')
  })
})
