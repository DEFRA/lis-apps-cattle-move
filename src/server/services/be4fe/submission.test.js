import { be4fe, submissions } from './client.js'
import {
  getSubmission,
  saveMovementType,
  startReport,
  submitReport
} from './submission.js'

vi.mock('./client.js', async (importOriginal) => ({
  ...(await importOriginal()),
  be4fe: { get: vi.fn(), post: vi.fn() },
  submissions: { startSubmission: vi.fn(), submit: vi.fn() }
}))

const key = { cph: '22/001/0001', submissionId: 'ABC-DEF-GHJ' }

describe('BE4FE movement report', () => {
  afterEach(() => {
    vi.clearAllMocks()
  })

  test('startReport gives the id of the report the BE4FE starts or continues', async () => {
    // Arrange
    vi.mocked(submissions.startSubmission).mockResolvedValue({
      submissionId: 'ABC-DEF-GHJ',
      status: 'DRAFT',
      animals: [{ animalId: 'UK200000000001', status: 'COMPLETE' }]
    })

    // Act
    const report = await startReport({ cph: '22/001/0001' })

    // Assert
    expect(vi.mocked(submissions.startSubmission)).toHaveBeenCalledWith({
      cph: '22/001/0001'
    })
    expect(report).toEqual({ submissionId: 'ABC-DEF-GHJ' })
  })

  test('getSubmission reads the report with its movement type and animals in order', async () => {
    // Arrange
    vi.mocked(be4fe.get).mockResolvedValue({
      payload: {
        'submission-id': 'ABC-DEF-GHJ',
        status: 'DRAFT',
        properties: [{ key: 'movementType', value: 'on', type: 'STRING' }],
        animals: [
          { 'animal-id': 'UK200000000002', status: 'COMPLETE' },
          { 'animal-id': 'UK200000000001', status: 'COMPLETE' }
        ]
      }
    })

    // Act
    const report = await getSubmission(key)

    // Assert
    expect(vi.mocked(be4fe.get)).toHaveBeenCalledWith(
      'submission/22/001/0001/ABC-DEF-GHJ'
    )
    expect(report).toEqual({
      submissionId: 'ABC-DEF-GHJ',
      status: 'DRAFT',
      movementType: 'on',
      animals: [{ animalId: 'UK200000000002' }, { animalId: 'UK200000000001' }]
    })
  })

  test('getSubmission gives no movement type before one is chosen', async () => {
    // Arrange
    vi.mocked(be4fe.get).mockResolvedValue({
      payload: { 'submission-id': 'ABC-DEF-GHJ', status: 'DRAFT' }
    })

    // Act
    const report = await getSubmission(key)

    // Assert
    expect(report).toEqual({
      submissionId: 'ABC-DEF-GHJ',
      status: 'DRAFT',
      animals: []
    })
  })

  test.each(['', '.', '..', 'start'])(
    'getSubmission is not found for the id %j, without asking the BE4FE',
    async (submissionId) => {
      // Act
      const call = getSubmission({ ...key, submissionId })

      // Assert
      await expect(call).rejects.toMatchObject({
        isBoom: true,
        output: { statusCode: 404 }
      })
      expect(vi.mocked(be4fe.get)).not.toHaveBeenCalled()
    }
  )

  test("saveMovementType saves it as the report's movementType property", async () => {
    // Act
    await saveMovementType({ ...key, movementType: 'off' })

    // Assert
    expect(vi.mocked(be4fe.post)).toHaveBeenCalledWith(
      'submission/22/001/0001/ABC-DEF-GHJ/properties',
      {
        properties: [{ key: 'movementType', value: 'off', type: 'STRING' }]
      }
    )
  })

  test('submitReport asks the BE4FE to send the report', async () => {
    // Act
    await submitReport(key)

    // Assert
    expect(vi.mocked(submissions.submit)).toHaveBeenCalledWith(key)
  })
})
