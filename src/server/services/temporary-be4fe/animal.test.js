import { getAnimals, removeAnimal, replaceAnimals } from './animal.js'
import { startReport, submitReport } from './submission.js'

let holdingCount = 0

/**
 * @returns {Promise<{ cph: string, submissionId: string }>} a new report on
 *   a holding no other test has used
 */
async function freshReport() {
  holdingCount += 1
  const holding = { cph: `41/001/${String(holdingCount).padStart(4, '0')}` }
  const { submissionId } = await startReport(holding)

  return { ...holding, submissionId }
}

describe('temporary movement report animals', () => {
  test("replaceAnimals makes the report's animals the rows, in order, each under its ear tag without spaces", async () => {
    // Arrange
    const report = await freshReport()
    const animals = [
      { earTagNumber: 'uk 200000 000002', movementDate: '26/11/2026' },
      { earTagNumber: 'UK200000000001', movementDate: '1/2/2026' }
    ]

    // Act
    await replaceAnimals({ ...report, animals })

    // Assert
    expect(await getAnimals(report)).toEqual([
      {
        animalId: 'UK200000000002',
        earTagNumber: 'uk 200000 000002',
        movementDate: '26/11/2026'
      },
      {
        animalId: 'UK200000000001',
        earTagNumber: 'UK200000000001',
        movementDate: '1/2/2026'
      }
    ])
  })

  test('replaceAnimals drops an animal that is not in the rows', async () => {
    // Arrange
    const report = await freshReport()
    await replaceAnimals({
      ...report,
      animals: [
        { earTagNumber: 'UK200000000001', movementDate: '26/11/2026' },
        { earTagNumber: 'UK200000000002', movementDate: '26/11/2026' }
      ]
    })

    // Act
    await replaceAnimals({
      ...report,
      animals: [{ earTagNumber: 'UK200000000002', movementDate: '26/11/2026' }]
    })

    // Assert
    expect(await getAnimals(report)).toEqual([
      {
        animalId: 'UK200000000002',
        earTagNumber: 'UK200000000002',
        movementDate: '26/11/2026'
      }
    ])
  })

  test('removeAnimal takes the animal out', async () => {
    // Arrange
    const report = await freshReport()
    await replaceAnimals({
      ...report,
      animals: [
        { earTagNumber: 'UK200000000001', movementDate: '26/11/2026' },
        { earTagNumber: 'UK200000000002', movementDate: '26/11/2026' }
      ]
    })

    // Act
    await removeAnimal({ ...report, animalId: 'UK200000000001' })

    // Assert
    expect(await getAnimals(report)).toEqual([
      {
        animalId: 'UK200000000002',
        earTagNumber: 'UK200000000002',
        movementDate: '26/11/2026'
      }
    ])
  })

  test('removeAnimal does nothing for an animal the report does not have', async () => {
    // Arrange
    const report = await freshReport()
    await replaceAnimals({
      ...report,
      animals: [{ earTagNumber: 'UK200000000001', movementDate: '26/11/2026' }]
    })

    // Act
    let error
    try {
      await removeAnimal({ ...report, animalId: 'UK200000000003' })
    } catch (e) {
      error = e
    }

    // Assert
    expect(error).toBeUndefined()
    expect(await getAnimals(report)).toHaveLength(1)
  })

  test('replaceAnimals throws conflict for a sent report', async () => {
    // Arrange
    const report = await freshReport()
    await replaceAnimals({
      ...report,
      animals: [{ earTagNumber: 'UK200000000001', movementDate: '26/11/2026' }]
    })
    await submitReport(report)

    // Act
    let error
    try {
      await replaceAnimals({ ...report, animals: [] })
    } catch (e) {
      error = e
    }

    // Assert
    expect(error.output.statusCode).toBe(409)
    expect(await getAnimals(report)).toHaveLength(1)
  })

  test('removeAnimal throws conflict for a sent report', async () => {
    // Arrange
    const report = await freshReport()
    await replaceAnimals({
      ...report,
      animals: [{ earTagNumber: 'UK200000000001', movementDate: '26/11/2026' }]
    })
    await submitReport(report)

    // Act
    let error
    try {
      await removeAnimal({ ...report, animalId: 'UK200000000001' })
    } catch (e) {
      error = e
    }

    // Assert
    expect(error.output.statusCode).toBe(409)
    expect(await getAnimals(report)).toHaveLength(1)
  })

  test('getAnimals throws not found for a report the holding does not have', async () => {
    // Arrange
    const report = await freshReport()

    // Act
    let error
    try {
      await getAnimals({ ...report, submissionId: '000-000-000' })
    } catch (e) {
      error = e
    }

    // Assert
    expect(error.output.statusCode).toBe(404)
  })
})
