import { be4fe } from '#server/services/be4fe/client.js'
import { findRegisteredEarTags, getHoldingCattle } from './data.js'

vi.mock('#server/services/be4fe/client.js', async (importOriginal) => ({
  ...(await importOriginal()),
  be4fe: { get: vi.fn(), post: vi.fn() }
}))

describe('BE4FE holding data', () => {
  afterEach(() => {
    vi.clearAllMocks()
  })

  test("getHoldingCattle asks for the holding's animals and gives them as the pages take them", async () => {
    // Arrange
    vi.mocked(be4fe.get).mockResolvedValue({
      payload: {
        cph: '22/001/0001',
        animals: [
          {
            eartag: 'UK200000000001',
            breed: 'Aberdeen Angus',
            'breed-code': 'AA',
            'date-of-birth': '2023-02-01',
            sex: 'Male',
            children: []
          }
        ]
      }
    })

    // Act
    const cattle = await getHoldingCattle({ cph: '22/001/0001' })

    // Assert
    expect(vi.mocked(be4fe.get)).toHaveBeenCalledWith(
      'data/22/001/0001/animals'
    )
    expect(cattle).toEqual([
      {
        earTagNumber: 'UK200000000001',
        dateOfBirth: '2023-02-01',
        sex: 'Male',
        breed: 'Aberdeen Angus'
      }
    ])
  })

  test('getHoldingCattle leaves out what the BE4FE does not know', async () => {
    // Arrange
    vi.mocked(be4fe.get).mockResolvedValue({
      payload: {
        cph: '22/001/0001',
        animals: [
          {
            eartag: 'UK200000000001',
            breed: null,
            'date-of-birth': null,
            sex: null
          }
        ]
      }
    })

    // Act
    const cattle = await getHoldingCattle({ cph: '22/001/0001' })

    // Assert
    expect(cattle).toEqual([
      {
        earTagNumber: 'UK200000000001',
        dateOfBirth: undefined,
        sex: undefined,
        breed: undefined
      }
    ])
  })

  test('getHoldingCattle gives none for a holding with no animals', async () => {
    // Arrange
    vi.mocked(be4fe.get).mockResolvedValue({
      payload: { cph: '99/999/9999', animals: [] }
    })

    // Act
    const cattle = await getHoldingCattle({ cph: '99/999/9999' })

    // Assert
    expect(cattle).toEqual([])
  })
  test('findRegisteredEarTags posts the whole list in one call and gives those the BE4FE finds', async () => {
    // Arrange
    vi.mocked(be4fe.post).mockResolvedValue({
      payload: { eartags: ['UK220002100005'] }
    })

    // Act
    const registered = await findRegisteredEarTags({
      earTagNumbers: ['UK220002100005', 'UK999999999999']
    })

    // Assert
    expect(vi.mocked(be4fe.post)).toHaveBeenCalledOnce()
    expect(vi.mocked(be4fe.post)).toHaveBeenCalledWith(
      'data/animals/registered',
      { eartags: ['UK220002100005', 'UK999999999999'] }
    )
    expect(registered).toEqual(['UK220002100005'])
  })

  test('findRegisteredEarTags gives none when the BE4FE names no ear tags', async () => {
    // Arrange
    vi.mocked(be4fe.post).mockResolvedValue({ payload: {} })

    // Act
    const registered = await findRegisteredEarTags({
      earTagNumbers: ['UK999999999999']
    })

    // Assert
    expect(registered).toEqual([])
  })

  test('findRegisteredEarTags lets a failing BE4FE through', async () => {
    // Arrange
    const error = new Error('down')
    vi.mocked(be4fe.post).mockRejectedValue(error)

    // Act
    const call = findRegisteredEarTags({ earTagNumbers: ['UK220002100005'] })

    // Assert
    await expect(call).rejects.toBe(error)
  })
})
