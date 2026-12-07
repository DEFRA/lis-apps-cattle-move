import { replaceAnimals } from './animal.js'
import { getHoldingCattle } from './data.js'
import {
  getSubmission,
  saveMovementType,
  startReport,
  submitReport
} from './submission.js'

const SUBMISSION_ID =
  /^[0-9A-HJKMNP-TV-Z]{3}-[0-9A-HJKMNP-TV-Z]{3}-[0-9A-HJKMNP-TV-Z]{3}$/

let holdingCount = 0

/**
 * @returns {{ cph: string }} a holding no other test has used, so each
 *   starts with no reports
 */
function freshHolding() {
  holdingCount += 1
  return { cph: `40/001/${String(holdingCount).padStart(4, '0')}` }
}

describe('temporary movement report submissions', () => {
  test('startReport starts a report with no movement type and no animals', async () => {
    // Arrange
    const holding = freshHolding()

    // Act
    const started = await startReport(holding)

    // Assert
    expect(started).toEqual({
      submissionId: expect.stringMatching(SUBMISSION_ID)
    })
    expect(
      await getSubmission({ ...holding, submissionId: started.submissionId })
    ).toEqual({
      submissionId: started.submissionId,
      status: 'DRAFT',
      movementType: undefined,
      animals: []
    })
  })

  test("startReport continues the holding's unsent report", async () => {
    // Arrange
    const holding = freshHolding()
    const { submissionId } = await startReport(holding)
    await saveMovementType({ ...holding, submissionId, movementType: 'off' })

    // Act
    const started = await startReport(holding)

    // Assert
    expect(started).toEqual({ submissionId })
  })

  test('startReport starts a new report once the last was sent', async () => {
    // Arrange
    const holding = freshHolding()
    const { submissionId } = await startReport(holding)
    await submitReport({ ...holding, submissionId })

    // Act
    const started = await startReport(holding)

    // Assert
    expect(started.submissionId).not.toBe(submissionId)
    expect(
      await getSubmission({ ...holding, submissionId: started.submissionId })
    ).toEqual({
      submissionId: started.submissionId,
      status: 'DRAFT',
      movementType: undefined,
      animals: []
    })
  })

  test('getSubmission throws not found for an id the holding does not have', async () => {
    // Arrange
    const holding = freshHolding()
    const other = freshHolding()
    const { submissionId } = await startReport(other)

    // Act
    let error
    try {
      await getSubmission({ ...holding, submissionId })
    } catch (e) {
      error = e
    }

    // Assert
    expect(error.output.statusCode).toBe(404)
  })

  test('getSubmission reads the id whatever its case', async () => {
    // Arrange
    const holding = freshHolding()
    const { submissionId } = await startReport(holding)

    // Act
    const submission = await getSubmission({
      ...holding,
      submissionId: submissionId.toLowerCase()
    })

    // Assert
    expect(submission.submissionId).toBe(submissionId)
  })

  test('saveMovementType keeps the animals', async () => {
    // Arrange
    const holding = freshHolding()
    const { submissionId } = await startReport(holding)
    await saveMovementType({ ...holding, submissionId, movementType: 'on' })
    await replaceAnimals({
      ...holding,
      submissionId,
      animals: [{ earTagNumber: 'UK400000000001', movementDate: '1/11/2026' }]
    })

    // Act
    await saveMovementType({ ...holding, submissionId, movementType: 'off' })

    // Assert
    expect(await getSubmission({ ...holding, submissionId })).toEqual({
      submissionId,
      status: 'DRAFT',
      movementType: 'off',
      animals: [{ animalId: 'UK400000000001' }]
    })
  })

  test('saveMovementType throws conflict for a sent report', async () => {
    // Arrange
    const holding = freshHolding()
    const { submissionId } = await startReport(holding)
    await saveMovementType({ ...holding, submissionId, movementType: 'on' })
    await submitReport({ ...holding, submissionId })

    // Act
    let error
    try {
      await saveMovementType({ ...holding, submissionId, movementType: 'off' })
    } catch (e) {
      error = e
    }

    // Assert
    expect(error.output.statusCode).toBe(409)
    expect(
      (await getSubmission({ ...holding, submissionId })).movementType
    ).toBe('on')
  })

  test('submitReport marks the report sent', async () => {
    // Arrange
    const holding = freshHolding()
    const { submissionId } = await startReport(holding)

    // Act
    await submitReport({ ...holding, submissionId })

    // Assert
    expect((await getSubmission({ ...holding, submissionId })).status).toBe(
      'SUBMITTED'
    )
  })

  test('submitReport leaves a report already sent as it is', async () => {
    // Arrange
    const holding = freshHolding()
    const { submissionId } = await startReport(holding)
    await saveMovementType({ ...holding, submissionId, movementType: 'off' })
    await submitReport({ ...holding, submissionId })

    // Act
    let error
    try {
      await submitReport({ ...holding, submissionId })
    } catch (e) {
      error = e
    }

    // Assert
    expect(error).toBeUndefined()
    expect(await getSubmission({ ...holding, submissionId })).toEqual({
      submissionId,
      status: 'SUBMITTED',
      movementType: 'off',
      animals: []
    })
  })

  test("submitReport leaves the holding's cattle as they were", async () => {
    // Arrange
    const holding = { cph: '22/001/0001' }
    const before = await getHoldingCattle(holding)
    const { submissionId } = await startReport(holding)
    await saveMovementType({ ...holding, submissionId, movementType: 'off' })
    await replaceAnimals({
      ...holding,
      submissionId,
      animals: [{ earTagNumber: 'UK200000000001', movementDate: '26/11/2026' }]
    })

    // Act
    await submitReport({ ...holding, submissionId })

    // Assert
    expect(await getHoldingCattle(holding)).toEqual(before)
  })
})
