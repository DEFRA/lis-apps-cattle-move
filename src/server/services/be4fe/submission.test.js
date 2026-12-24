import Boom from '@hapi/boom'

import { submissionsFor } from './client.js'
import {
  getDraftReport,
  getSubmission,
  startNewReport,
  submitReport
} from './submission.js'

const clients = vi.hoisted(() => {
  const client = () => ({
    getDraft: vi.fn(),
    replaceDraft: vi.fn(),
    getSubmission: vi.fn(),
    submit: vi.fn()
  })

  return { off: client(), on: client() }
})

vi.mock('./client.js', () => ({
  submissionsFor: vi.fn((direction) => clients[direction])
}))

const key = { cph: '22/001/0001', submissionId: 'ABC-DEF-GHJ' }

describe('BE4FE movement report', () => {
  afterEach(() => {
    vi.clearAllMocks()
  })

  test.each([
    ['off', 'on'],
    ['on', 'off']
  ])(
    'getDraftReport reads the draft of the direction (%s)',
    async (direction, other) => {
      // Arrange
      clients[direction].getDraft.mockResolvedValueOnce({
        submissionId: 'ABC-DEF-GHJ',
        status: 'DRAFT',
        createdDate: '2026-12-23T10:00:00Z',
        animals: [{ animalId: 'UK200000000001', status: 'COMPLETE' }]
      })

      // Act
      const draft = await getDraftReport({ cph: '22/001/0001', direction })

      // Assert
      expect(clients[direction].getDraft).toHaveBeenCalledWith({
        cph: '22/001/0001'
      })
      expect(clients[other].getDraft).not.toHaveBeenCalled()
      expect(draft).toEqual({
        submissionId: 'ABC-DEF-GHJ',
        createdDate: '2026-12-23T10:00:00Z',
        animals: [{ animalId: 'UK200000000001', status: 'COMPLETE' }]
      })
    }
  )

  test('getDraftReport gives null for a direction with no draft', async () => {
    // Arrange
    clients.off.getDraft.mockResolvedValueOnce(null)

    // Act
    const draft = await getDraftReport({ cph: '22/001/0001', direction: 'off' })

    // Assert
    expect(draft).toBeNull()
  })

  test.each([
    ['getDraftReport', getDraftReport],
    ['startNewReport', startNewReport]
  ])(
    '%s throws not found for a direction that is not off or on',
    async (_name, call) => {
      // Arrange
      vi.mocked(submissionsFor).mockImplementationOnce(() => {
        throw Boom.notFound()
      })

      // Act
      let error
      try {
        await call({ cph: '22/001/0001', direction: 'sideways' })
      } catch (e) {
        error = e
      }

      // Assert
      expect(submissionsFor).toHaveBeenCalledWith('sideways')
      expect(error).toMatchObject({
        isBoom: true,
        output: { statusCode: 404 }
      })
    }
  )

  test.each([
    ['off', 'on'],
    ['on', 'off']
  ])(
    'startNewReport replaces the draft of the direction only (%s)',
    async (direction, other) => {
      // Arrange
      clients[direction].replaceDraft.mockResolvedValueOnce({
        submissionId: 'ABC-DEF-GHJ',
        status: 'DRAFT',
        createdDate: '2026-12-23T10:00:00Z',
        animals: []
      })

      // Act
      const report = await startNewReport({ cph: '22/001/0001', direction })

      // Assert
      expect(clients[direction].replaceDraft).toHaveBeenCalledWith({
        cph: '22/001/0001'
      })
      expect(clients[other].replaceDraft).not.toHaveBeenCalled()
      expect(report).toEqual({ submissionId: 'ABC-DEF-GHJ' })
    }
  )

  test.each(['off', 'on'])(
    'getSubmission reads the report from the %s client',
    async (direction) => {
      // Arrange
      const held = {
        submissionId: 'ABC-DEF-GHJ',
        status: 'DRAFT',
        createdDate: '2026-12-23T10:00:00Z',
        animals: [
          { animalId: 'UK200000000002', status: 'COMPLETE' },
          { animalId: 'UK200000000001', status: 'COMPLETE' }
        ]
      }
      clients[direction].getSubmission.mockResolvedValue(held)

      // Act
      const report = await getSubmission({ ...key, direction })

      // Assert
      expect(clients[direction].getSubmission).toHaveBeenCalledWith(key)
      expect(report).toBe(held)
    }
  )

  test('getSubmission lets a not found from the BE4FE through', async () => {
    // Arrange
    clients.on.getSubmission.mockRejectedValue(Boom.notFound())

    // Act
    const call = getSubmission({ ...key, direction: 'on' })

    // Assert
    await expect(call).rejects.toMatchObject({
      isBoom: true,
      output: { statusCode: 404 }
    })
  })

  test.each(['off', 'on'])(
    'submitReport asks the %s client to send the report',
    async (direction) => {
      // Act
      await submitReport({ ...key, direction })

      // Assert
      expect(clients[direction].submit).toHaveBeenCalledWith(key)
    }
  )
})
