import { describe, expect, it } from 'vitest'

import { listAgents } from './agents.js'
import { checkContentCoherence } from './coherence.js'
import { rootDir } from './paths.js'
import { listCategories } from './skills.js'

describe('content coherence', () => {
  const report = checkContentCoherence(rootDir)

  it('should find no problem in the repository content', () => {
    // Then
    expect(report.problems).toEqual([])
  })

  it('should see every persona the site lists', () => {
    // Then
    expect(report.personas).toBe(listAgents().length)
  })

  it('should see every skill the site lists', () => {
    // When
    const siteSkills = listCategories().reduce((total, category) => total + category.skills.length, 0)

    // Then
    expect(report.skills).toBe(siteSkills)
  })
})
