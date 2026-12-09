import { findRegisteredEarTags, getHoldingCattle } from './data.js'

describe('temporary holding data', () => {
  test("getHoldingCattle gives Oakfield Farm's cattle with breed, sex and date of birth", async () => {
    // Arrange
    const holding = { cph: '22/001/0001' }

    // Act
    const cattle = await getHoldingCattle(holding)

    // Assert
    expect(cattle).toHaveLength(20)
    expect(cattle.slice(0, 3)).toEqual([
      {
        earTagNumber: 'UK200000000001',
        dateOfBirth: '2023-02-01',
        sex: 'Male',
        breed: 'Aberdeen Angus'
      },
      {
        earTagNumber: 'UK200000000002',
        dateOfBirth: '2023-02-08',
        sex: 'Male',
        breed: 'Hereford'
      },
      {
        earTagNumber: 'UK200000000003',
        dateOfBirth: '2023-02-15',
        sex: 'Male',
        breed: 'Charolais'
      }
    ])
  })

  test.each([
    ['22/001/0001', 'UK200000000020', 'Male'],
    ['02/202/0021', 'UK400000000020', 'Female']
  ])(
    'getHoldingCattle gives %s twenty cattle, the last %s',
    async (cph, earTagNumber, sex) => {
      // Arrange
      const holding = { cph }

      // Act
      const cattle = await getHoldingCattle(holding)

      // Assert
      expect(cattle).toHaveLength(20)
      expect(cattle.at(-1)).toEqual({
        earTagNumber,
        dateOfBirth: '2023-02-21',
        sex,
        breed: 'Charolais'
      })
    }
  )

  test('getHoldingCattle gives none for a holding with no fixture', async () => {
    // Arrange
    const holding = { cph: '99/999/9999' }

    // Act
    const cattle = await getHoldingCattle(holding)

    // Assert
    expect(cattle).toEqual([])
  })

  test('findRegisteredEarTags gives the tags that are an animal on any holding, however spaced or cased', async () => {
    // Arrange
    const earTagNumbers = [
      'uk 200000 000002',
      'UK999999999999',
      'Uk400000000001'
    ]

    // Act
    const registered = await findRegisteredEarTags({ earTagNumbers })

    // Assert
    expect(registered).toEqual(['UK200000000002', 'UK400000000001'])
  })

  test('findRegisteredEarTags gives none for a tag that is no animal', async () => {
    // Arrange
    const earTagNumbers = ['UK12345', 'UK999999999999']

    // Act
    const registered = await findRegisteredEarTags({ earTagNumbers })

    // Assert
    expect(registered).toEqual([])
  })
})
