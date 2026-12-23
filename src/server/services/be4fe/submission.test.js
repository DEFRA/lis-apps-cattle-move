import Boom from '@hapi/boom'

import { submissionsFor } from './client.js'
import { getSubmission, startReport, submitReport } from './submission.js'

const clients = vi.hoisted(() => {
  const client = () => ({
    startSubmission: vi.fn(),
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

  test.each(['off', 'on'])(
    'startReport gives the id and animals of the %s-movement report the BE4FE starts or continues',
    async (direction) => {
      // Arrange
      clients[direction].startSubmission.mockResolvedValue({
        submissionId: 'ABC-DEF-GHJ',
        status: 'DRAFT',
        createdDate: '2026-12-23T10:00:00Z',
        animals: [{ animalId: 'UK200000000001', status: 'COMPLETE' }]
      })

      // Act
      const report = await startReport({ cph: '22/001/0001', direction })

      // Assert
      expect(vi.mocked(submissionsFor)).toHaveBeenCalledWith(direction)
      expect(clients[direction].startSubmission).toHaveBeenCalledWith({
        cph: '22/001/0001'
      })
      expect(report).toEqual({
        submissionId: 'ABC-DEF-GHJ',
        animals: [{ animalId: 'UK200000000001', status: 'COMPLETE' }]
      })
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
