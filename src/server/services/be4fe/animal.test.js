import { submissions } from './client.js'
import { getAnimals, removeAnimal, replaceAnimals } from './animal.js'

vi.mock('./client.js', async (importOriginal) => ({
  ...(await importOriginal()),
  submissions: {
    getSubmission: vi.fn(),
    getAnimal: vi.fn(),
    saveAnimal: vi.fn(),
    removeAnimal: vi.fn()
  }
}))

const key = { cph: '22/001/0001', submissionId: 'ABC-DEF-GHJ' }

/**
 * @param {string[]} animalIds
 * @returns {void} the BE4FE holds a report with these animals, in order
 */
function holding(animalIds) {
  vi.mocked(submissions.getSubmission).mockResolvedValue({
    submissionId: key.submissionId,
    status: 'DRAFT',
    animals: animalIds.map((animalId) => ({ animalId, status: 'COMPLETE' }))
  })
}

/**
 * @returns {string[]} each write to the BE4FE, in the order made
 */
function writes() {
  const calls = [
    ...vi
      .mocked(submissions.removeAnimal)
      .mock.calls.map(([{ animalId }], index) => ({
        order: vi.mocked(submissions.removeAnimal).mock.invocationCallOrder[
          index
        ],
        write: `remove ${animalId}`
      })),
    ...vi
      .mocked(submissions.saveAnimal)
      .mock.calls.map(([{ animalId }], index) => ({
        order: vi.mocked(submissions.saveAnimal).mock.invocationCallOrder[
          index
        ],
        write: `save ${animalId}`
      }))
  ]

  return calls.sort((a, b) => a.order - b.order).map(({ write }) => write)
}

describe('BE4FE movement report animals', () => {
  afterEach(() => {
    vi.clearAllMocks()
  })

  test('getAnimals gives each animal of the report in order, its movement date as typed on the pages', async () => {
    // Arrange
    holding(['UK200000000002', 'UK200000000001'])
    vi.mocked(submissions.getAnimal).mockImplementation(
      async ({ animalId }) => ({
        animalId,
        status: 'COMPLETE',
        data: [
          { key: 'earTagNumber', value: animalId, type: 'STRING' },
          { key: 'movementDate', value: '2026-11-26', type: 'DATEONLY' }
        ]
      })
    )

    // Act
    const animals = await getAnimals(key)

    // Assert
    expect(animals).toEqual([
      {
        animalId: 'UK200000000002',
        earTagNumber: 'UK200000000002',
        movementDate: '26/11/2026'
      },
      {
        animalId: 'UK200000000001',
        earTagNumber: 'UK200000000001',
        movementDate: '26/11/2026'
      }
    ])
  })

  test('getAnimals gives an animal saved without all its answers by its id, and a date it cannot read as held', async () => {
    // Arrange
    holding(['UK200000000001', 'UK200000000002'])
    vi.mocked(submissions.getAnimal).mockImplementation(
      async ({ animalId }) => ({
        animalId,
        status: 'COMPLETE',
        data:
          animalId === 'UK200000000001'
            ? [{ key: 'movementDate', value: null, type: 'DATEONLY' }]
            : [{ key: 'movementDate', value: 'not a date', type: 'DATEONLY' }]
      })
    )

    // Act
    const animals = await getAnimals(key)

    // Assert
    expect(animals).toEqual([
      {
        animalId: 'UK200000000001',
        earTagNumber: 'UK200000000001',
        movementDate: ''
      },
      {
        animalId: 'UK200000000002',
        earTagNumber: 'UK200000000002',
        movementDate: 'not a date'
      }
    ])
  })

  test('replaceAnimals saves each animal with its movement date as an ISO date', async () => {
    // Arrange
    holding([])

    // Act
    await replaceAnimals({
      ...key,
      animals: [{ earTagNumber: 'UK220002100005', movementDate: '1/12/2026' }]
    })

    // Assert
    expect(vi.mocked(submissions.saveAnimal)).toHaveBeenCalledWith({
      ...key,
      animalId: 'UK220002100005',
      status: 'COMPLETE',
      data: [
        { key: 'earTagNumber', value: 'UK220002100005', type: 'STRING' },
        { key: 'movementDate', value: '2026-12-01', type: 'DATEONLY' }
      ]
    })
  })

  test('replaceAnimals takes out the animals no longer given', async () => {
    // Arrange
    holding(['UK200000000001', 'UK200000000002'])

    // Act
    await replaceAnimals({
      ...key,
      animals: [{ earTagNumber: 'UK200000000001', movementDate: '1/12/2026' }]
    })

    // Assert
    expect(writes()).toEqual(['remove UK200000000002', 'save UK200000000001'])
  })

  test('replaceAnimals keeps the order given, saving again from the first animal out of place', async () => {
    // Arrange
    holding(['UK200000000001', 'UK200000000002', 'UK200000000003'])

    // Act
    await replaceAnimals({
      ...key,
      animals: [
        { earTagNumber: 'UK200000000001', movementDate: '1/12/2026' },
        { earTagNumber: 'UK200000000003', movementDate: '1/12/2026' },
        { earTagNumber: 'UK200000000002', movementDate: '1/12/2026' }
      ]
    })

    // Assert
    expect(writes()).toEqual([
      'remove UK200000000002',
      'remove UK200000000003',
      'save UK200000000001',
      'save UK200000000003',
      'save UK200000000002'
    ])
  })

  test('replaceAnimals makes one write at a time', async () => {
    // Arrange
    holding(['UK200000000001'])
    let inFlight = 0
    let mostInFlight = 0
    const write = async () => {
      inFlight += 1
      mostInFlight = Math.max(mostInFlight, inFlight)
      await new Promise((resolve) => setTimeout(resolve, 1))
      inFlight -= 1
    }
    vi.mocked(submissions.removeAnimal).mockImplementation(write)
    vi.mocked(submissions.saveAnimal).mockImplementation(write)

    // Act
    await replaceAnimals({
      ...key,
      animals: [
        { earTagNumber: 'UK200000000002', movementDate: '1/12/2026' },
        { earTagNumber: 'UK200000000003', movementDate: '1/12/2026' }
      ]
    })

    // Assert
    expect(mostInFlight).toBe(1)
  })

  test('removeAnimal takes the animal out by its ear tag, however it is spaced or cased', async () => {
    // Act
    await removeAnimal({ ...key, animalId: 'uk 200000 000001' })

    // Assert
    expect(vi.mocked(submissions.removeAnimal)).toHaveBeenCalledWith({
      ...key,
      animalId: 'UK200000000001'
    })
  })
})
