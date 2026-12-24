/**
 * Test suite for Static Controller
 */

import { IncomingMessage, ServerResponse } from 'http'
import { beforeEach, describe, expect, it, type Mock, type Mocked, vi } from 'vitest'

// Mock fs module
vi.mock('fs', () => ({
  readFileSync: vi.fn(),
}))

const failWith = (code: string) => () => {
  throw Object.assign(new Error(code), { code })
}

describe('Static Controllers', () => {
  let staticController: typeof import('./static.controller.js').staticController
  let licenseController: typeof import('./static.controller.js').licenseController
  let mockReadFileSync: Mock
  let mockReq: Partial<IncomingMessage>
  let mockRes: Mocked<Partial<ServerResponse>>

  beforeEach(async () => {
    vi.resetAllMocks()

    const fs = await import('fs')
    mockReadFileSync = fs.readFileSync as Mock

    mockReq = {
      url: '/css/output.css',
      method: 'GET',
    }

    mockRes = {
      writeHead: vi.fn().mockReturnThis(),
      end: vi.fn().mockReturnThis(),
      setHeader: vi.fn().mockReturnThis(),
    } as Mocked<Partial<ServerResponse>>

    const module = await import('./static.controller.js')
    staticController = module.staticController
    licenseController = module.licenseController
  })

  describe('staticController', () => {
    describe('serving static files', () => {
      const cases: Array<[string, string, string]> = [
        ['CSS', '/css/output.css', 'text/css'],
        ['JS', '/js/app.js', 'text/javascript'],
        ['JSON', '/data/config.json', 'application/json'],
        ['PNG', '/images/logo.png', 'image/png'],
        ['JPG', '/images/photo.jpg', 'image/jpeg'],
        ['GIF', '/images/animation.gif', 'image/gif'],
        ['SVG', '/images/icon.svg', 'image/svg+xml'],
        ['unknown', '/files/data.bin', 'application/octet-stream'],
      ]

      it.each(cases)('should serve %s files with the right MIME type', (_label, url, contentType) => {
        const content = Buffer.from('content')
        mockReadFileSync.mockReturnValue(content)
        mockReq.url = url

        staticController(mockReq as IncomingMessage, mockRes as ServerResponse)

        expect(mockRes.setHeader).toHaveBeenCalledWith('Content-Type', contentType)
        expect(mockRes.writeHead).toHaveBeenCalledWith(200)
        expect(mockRes.end).toHaveBeenCalledWith(content)
      })

      it('should ignore the query string when looking for the file', () => {
        mockReadFileSync.mockReturnValue(Buffer.from('css'))
        mockReq.url = '/css/output.css?v=2'

        staticController(mockReq as IncomingMessage, mockRes as ServerResponse)

        expect(mockReadFileSync.mock.calls[0][0]).toMatch(/public\/css\/output\.css$/)
        expect(mockRes.writeHead).toHaveBeenCalledWith(200)
      })
    })

    describe('file not found', () => {
      it('should return a French 404 when the file does not exist', () => {
        mockReadFileSync.mockImplementation(failWith('ENOENT'))
        mockReq.url = '/css/nonexistent.css'

        staticController(mockReq as IncomingMessage, mockRes as ServerResponse)

        expect(mockRes.writeHead).toHaveBeenCalledWith(404)
        expect(mockRes.end).toHaveBeenCalledWith(expect.stringContaining('Page introuvable'))
      })

      it('should return 404 for a directory', () => {
        mockReadFileSync.mockImplementation(failWith('EISDIR'))
        mockReq.url = '/css/'

        staticController(mockReq as IncomingMessage, mockRes as ServerResponse)

        expect(mockRes.writeHead).toHaveBeenCalledWith(404)
      })

      it('should return 404 when a parent of the path is a file', () => {
        mockReadFileSync.mockImplementation(failWith('ENOTDIR'))
        mockReq.url = '/css/output.css/nested'

        staticController(mockReq as IncomingMessage, mockRes as ServerResponse)

        expect(mockRes.writeHead).toHaveBeenCalledWith(404)
      })

      it('should let an unexpected read error reach the router before any header is sent', () => {
        mockReadFileSync.mockImplementation(failWith('EACCES'))

        expect(() => staticController(mockReq as IncomingMessage, mockRes as ServerResponse)).toThrow('EACCES')
        expect(mockRes.writeHead).not.toHaveBeenCalled()
      })

      it('should return 404 when the URL is undefined', () => {
        mockReq.url = undefined

        staticController(mockReq as IncomingMessage, mockRes as ServerResponse)

        expect(mockRes.writeHead).toHaveBeenCalledWith(404)
        expect(mockReadFileSync).not.toHaveBeenCalled()
      })
    })

    describe('path traversal', () => {
      const attacks = [
        '/css/../../package.json',
        '/css/../../../../etc/passwd',
        '/css/..%2f..%2fpackage.json',
        '/css/%2e%2e/%2e%2e/package.json',
        '/css/%zz',
        '/css/output.css%00.png',
      ]

      it.each(attacks)('should answer 404 without touching the filesystem for %s', url => {
        mockReq.url = url

        staticController(mockReq as IncomingMessage, mockRes as ServerResponse)

        expect(mockRes.writeHead).toHaveBeenCalledWith(404)
        expect(mockReadFileSync).not.toHaveBeenCalled()
      })
    })
  })

  describe('licenseController', () => {
    it('should serve LICENSE file when it exists', () => {
      const licenseContent = 'MIT License\n\nCopyright...'

      mockReadFileSync.mockReturnValue(licenseContent)
      mockReq.url = '/LICENSE'

      licenseController(mockReq as IncomingMessage, mockRes as ServerResponse)

      expect(mockRes.setHeader).toHaveBeenCalledWith('Content-Type', 'text/plain;charset=utf-8')
      expect(mockRes.writeHead).toHaveBeenCalledWith(200)
      expect(mockRes.end).toHaveBeenCalledWith(licenseContent)
    })

    it('should return a French 404 when LICENSE file does not exist', () => {
      mockReadFileSync.mockImplementation(failWith('ENOENT'))
      mockReq.url = '/LICENSE'

      licenseController(mockReq as IncomingMessage, mockRes as ServerResponse)

      expect(mockRes.writeHead).toHaveBeenCalledWith(404)
      expect(mockRes.end).toHaveBeenCalledWith(expect.stringContaining('Page introuvable'))
    })

    it('should let a read error reach the router, which answers 500', () => {
      mockReadFileSync.mockImplementation(() => {
        throw new Error('File system error')
      })

      expect(() => licenseController(mockReq as IncomingMessage, mockRes as ServerResponse)).toThrow(
        'File system error',
      )
    })
  })
})
