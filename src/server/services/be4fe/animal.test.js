import Boom from '@hapi/boom'

import { submissionsFor } from './client.js'
import { getAnimal, getAnimals, removeAnimal, saveAnimal } from './animal.js'

const clients = vi.hoisted(() => {
  const client = () => ({
    getSubmission: vi.fn(),
    getAnimal: vi.fn(),
    saveAnimal: vi.fn(),
    removeAnimal: vi.fn()
  })

  return { off: client(), on: client() }
})

vi.mock('./client.js', () => ({
  submissionsFor: vi.fn((direction) => clients[direction])
}))

const key = { cph: '22/001/0001', submissionId: 'ABC-DEF-GHJ' }
const offKey = { ...key, direction: 'off' }

/**
 * @param {string[]} animalIds
 * @returns {void} the off client holds a report with these animals, in order
 */
function holding(animalIds) {
  clients.off.getSubmission.mockResolvedValue({
    submissionId: key.submissionId,
    status: 'DRAFT',
    animals: animalIds.map((animalId) => ({ animalId, status: 'COMPLETE' }))
  })
}

describe('BE4FE movement report animals', () => {
  afterEach(() => {
    vi.clearAllMocks()
  })

  test('getAnimal gives the animal, its movement date as typed on the pages', async () => {
    // Arrange
    clients.on.getAnimal.mockResolvedValue({
      animalId: 'UK200000000001',
      status: 'COMPLETE',
      data: [
        { key: 'earTagNumber', value: 'UK200000000001', type: 'STRING' },
        { key: 'movementDate', value: '2026-11-26', type: 'DATEONLY' }
      ]
    })

    // Act
    const animal = await getAnimal({
      ...key,
      direction: 'on',
      animalId: 'UK200000000001'
    })

    // Assert
    expect(vi.mocked(submissionsFor)).toHaveBeenCalledWith('on')
    expect(clients.on.getAnimal).toHaveBeenCalledWith({
      ...key,
      animalId: 'UK200000000001'
    })
    expect(animal).toEqual({
      animalId: 'UK200000000001',
      earTagNumber: 'UK200000000001',
      movementDate: '26/11/2026'
    })
  })

  test('getAnimal lets a not found from the BE4FE through', async () => {
    // Arrange
    clients.off.getAnimal.mockRejectedValue(Boom.notFound())

    // Act
    const call = getAnimal({ ...offKey, animalId: 'UK200000000001' })

    // Assert
    await expect(call).rejects.toMatchObject({
      isBoom: true,
      output: { statusCode: 404 }
    })
  })

  test('getAnimals gives each animal of the report in order, its movement date as typed on the pages', async () => {
    // Arrange
    holding(['UK200000000002', 'UK200000000001'])
    clients.off.getAnimal.mockImplementation(async ({ animalId }) => ({
      animalId,
      status: 'COMPLETE',
      data: [
        { key: 'earTagNumber', value: animalId, type: 'STRING' },
        { key: 'movementDate', value: '2026-11-26', type: 'DATEONLY' }
      ]
    }))

    // Act
    const animals = await getAnimals(offKey)

    // Assert
    expect(clients.off.getSubmission).toHaveBeenCalledWith(key)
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
    clients.off.getAnimal.mockImplementation(async ({ animalId }) => ({
      animalId,
      status: 'COMPLETE',
      data:
        animalId === 'UK200000000001'
          ? [{ key: 'movementDate', value: null, type: 'DATEONLY' }]
          : [{ key: 'movementDate', value: 'not a date', type: 'DATEONLY' }]
    }))

    // Act
    const animals = await getAnimals(offKey)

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

  test('saveAnimal saves a new animal under its plain ear tag, complete, with its movement date as an ISO date', async () => {
    // Act
    const saved = await saveAnimal({
      ...key,
      direction: 'on',
      animal: { earTagNumber: 'uk 220002 100005', movementDate: '1/12/2026' }
    })

    // Assert
    expect(clients.on.saveAnimal).toHaveBeenCalledWith({
      ...key,
      animalId: 'UK220002100005',
      previousAnimalId: undefined,
      status: 'COMPLETE',
      data: [
        { key: 'earTagNumber', value: 'uk 220002 100005', type: 'STRING' },
        { key: 'movementDate', value: '2026-12-01', type: 'DATEONLY' }
      ]
    })
    expect(saved).toEqual({ animalId: 'UK220002100005' })
  })

  test('saveAnimal passes the id the animal was saved under before', async () => {
    // Act
    const saved = await saveAnimal({
      ...offKey,
      animalId: 'uk220002100005',
      animal: { earTagNumber: 'UK220002100006', movementDate: '1/12/2026' }
    })

    // Assert
    expect(clients.off.saveAnimal).toHaveBeenCalledWith(
      expect.objectContaining({
        animalId: 'UK220002100006',
        previousAnimalId: 'UK220002100005'
      })
    )
    expect(saved).toEqual({ animalId: 'UK220002100006' })
  })

  test('removeAnimal takes the animal out by its ear tag, however it is spaced or cased', async () => {
    // Act
    await removeAnimal({ ...offKey, animalId: 'uk 200000 000001' })

    // Assert
    expect(clients.off.removeAnimal).toHaveBeenCalledWith({
      ...key,
      animalId: 'UK200000000001'
    })
  })
})
