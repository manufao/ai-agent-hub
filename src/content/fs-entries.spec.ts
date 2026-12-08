import { existsSync, readdirSync, statSync } from 'fs'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { isFile, listEntries, OPENS_FRONTMATTER, unterminatedFrontmatter } from './fs-entries.js'

vi.mock('fs', () => ({ existsSync: vi.fn(), readdirSync: vi.fn(), statSync: vi.fn() }))

const existsSyncMock = vi.mocked(existsSync)
const readdirSyncMock = vi.mocked(readdirSync)
const statSyncMock = vi.mocked(statSync)

describe('fs-entries', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  describe('listEntries', () => {
    beforeEach(() => {
      existsSyncMock.mockReturnValue(true)
      readdirSyncMock.mockReturnValue([
        { name: 'b.md', isFile: () => true, isDirectory: () => false },
        { name: 'a', isFile: () => false, isDirectory: () => true },
      ] as unknown as ReturnType<typeof readdirSync>)
    })

    it('should return nothing when the folder is absent', () => {
      // Given
      existsSyncMock.mockReturnValue(false)

      // When
      const entries = listEntries('/repo/x', 'any')

      // Then
      expect(entries).toEqual([])
    })

    it.each([
      { kind: 'file', expected: ['b.md'] },
      { kind: 'directory', expected: ['a'] },
      { kind: 'any', expected: ['a', 'b.md'] },
    ] as const)('should list the sorted $kind entries', ({ kind, expected }) => {
      // When
      const entries = listEntries('/repo/x', kind)

      // Then
      expect(entries).toEqual(expected)
    })
  })

  describe('isFile', () => {
    it.each([
      { stat: { isFile: () => true }, expected: true },
      { stat: { isFile: () => false }, expected: false },
      { stat: undefined, expected: false },
    ])('should return $expected for $stat', ({ stat, expected }) => {
      // Given
      statSyncMock.mockReturnValue(stat as unknown as ReturnType<typeof statSync>)

      // When / Then
      expect(isFile('/repo/x')).toBe(expected)
    })
  })

  describe('OPENS_FRONTMATTER', () => {
    it('should match a text opened by --- and nothing else', () => {
      // When / Then
      expect(OPENS_FRONTMATTER.test('---\na: 1\n')).toBe(true)
      expect(OPENS_FRONTMATTER.test('# Titre\n')).toBe(false)
    })
  })

  describe('unterminatedFrontmatter', () => {
    it('should name the file in the message', () => {
      // When
      const message = unterminatedFrontmatter('a.md')

      // Then
      expect(message).toBe('a.md : en-tête ouvert par --- mais jamais fermé. Ajoutez la ligne --- qui le ferme.')
    })
  })
})
