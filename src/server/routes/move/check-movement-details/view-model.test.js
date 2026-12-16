import { buildViewModel } from './view-model.js'

const params = { cph: '22/001/0001', submissionId: '7ZK-M3Q-A9D' }
const REPORT_PATH = '/holdings/22/001/0001/cattle/move/7ZK-M3Q-A9D'
const HOLDING_CATTLE = [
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
  }
]
const FIRST = {
  animalId: 'UK200000000001',
  earTagNumber: 'uk 200000 000001',
  movementDate: '26/11/2026'
}
const SECOND = {
  animalId: 'UK200000000002',
  earTagNumber: 'UK200000000002',
  movementDate: '1/11/2026'
}

/**
 * @param {object} card
 * @returns {[string, string][]} the card's rows as key and value
 */
function rowsOf(card) {
  return card.rows.map(({ key, value }) => [key.text, value.text])
}

describe('check movement details view model', () => {
  test('off movement card shows ear tag, date of birth, sex, breed and Off movement date', () => {
    // Act
    const result = buildViewModel({
      request: { params },
      movementType: 'off',
      animals: [FIRST],
      holdingCattle: HOLDING_CATTLE
    })

    // Assert
    expect(result.pageTitle).toBe('Check movement details')
    expect(result.heading).toBe('Check movement details')
    expect(result.cards).toHaveLength(1)
    expect(result.cards[0].title).toBe('Animal 1')
    expect(rowsOf(result.cards[0])).toEqual([
      ['Ear tag number', 'UK 200000 000001'],
      ['Date of birth', '1 February 2023'],
      ['Sex', 'Male'],
      ['Breed', 'Aberdeen Angus'],
      ['Off movement date', '26 November 2026']
    ])
  })

  test('on movement card shows ear tag and On movement date only', () => {
    // Act
    const result = buildViewModel({
      request: { params },
      movementType: 'on',
      animals: [
        {
          animalId: 'UK400000000001',
          earTagNumber: 'UK400000000001',
          movementDate: '1/11/2026'
        }
      ],
      holdingCattle: []
    })

    // Assert
    expect(rowsOf(result.cards[0])).toEqual([
      ['Ear tag number', 'UK 400000 000001'],
      ['On movement date', '1 November 2026']
    ])
    expect(result.movementTypeRows[0].value.text).toBe('On movement')
  })

  test('an off movement animal the BE4FE knows little of shows blank date of birth, sex and breed', () => {
    // Act
    const result = buildViewModel({
      request: { params },
      movementType: 'off',
      animals: [FIRST],
      holdingCattle: [{ earTagNumber: 'UK200000000001' }]
    })

    // Assert
    expect(rowsOf(result.cards[0])).toEqual([
      ['Ear tag number', 'UK 200000 000001'],
      ['Date of birth', ''],
      ['Sex', ''],
      ['Breed', ''],
      ['Off movement date', '26 November 2026']
    ])
  })

  test('an off movement animal no longer on the holding shows ear tag and date only', () => {
    // Act
    const result = buildViewModel({
      request: { params },
      movementType: 'off',
      animals: [FIRST],
      holdingCattle: [HOLDING_CATTLE[1]]
    })

    // Assert
    expect(rowsOf(result.cards[0])).toEqual([
      ['Ear tag number', 'UK 200000 000001'],
      ['Off movement date', '26 November 2026']
    ])
  })

  test('one animal has Change and no Remove', () => {
    // Act
    const result = buildViewModel({
      request: { params },
      movementType: 'off',
      animals: [FIRST],
      holdingCattle: HOLDING_CATTLE
    })

    // Assert
    expect(result.cards[0]).toMatchObject({
      name: 'animal 1',
      changeHref: `${REPORT_PATH}/movement-details?return=check#earTagNumber-1`
    })
    expect(result.cards[0].removeValue).toBeUndefined()
  })

  test('two animals each have Change and Remove naming the animal', () => {
    // Act
    const result = buildViewModel({
      request: { params },
      movementType: 'off',
      animals: [FIRST, SECOND],
      holdingCattle: HOLDING_CATTLE
    })

    // Assert
    expect(result.cards).toMatchObject([
      {
        title: 'Animal 1',
        name: 'animal 1',
        changeHref: `${REPORT_PATH}/movement-details?return=check#earTagNumber-1`,
        removeValue: 'UK200000000001'
      },
      {
        title: 'Animal 2',
        name: 'animal 2',
        changeHref: `${REPORT_PATH}/movement-details?return=check#earTagNumber-2`,
        removeValue: 'UK200000000002'
      }
    ])
    expect(result.formAction).toBe(`${REPORT_PATH}/check-movement-details`)
  })

  test('gives each card an id and Remove the card before it, or the first', () => {
    // Arrange
    const third = { ...SECOND, animalId: 'UK200000000003' }

    // Act
    const result = buildViewModel({
      request: { params },
      movementType: 'off',
      animals: [FIRST, SECOND, third],
      holdingCattle: HOLDING_CATTLE
    })

    // Assert
    expect(result.cards).toMatchObject([
      {
        id: 'animal-1',
        removeAction: `${REPORT_PATH}/check-movement-details#animal-1`
      },
      {
        id: 'animal-2',
        removeAction: `${REPORT_PATH}/check-movement-details#animal-1`
      },
      {
        id: 'animal-3',
        removeAction: `${REPORT_PATH}/check-movement-details#animal-2`
      }
    ])
  })

  test('Change movement type links to movement-type?return=check', () => {
    // Act
    const result = buildViewModel({
      request: { params },
      movementType: 'off',
      animals: [FIRST],
      holdingCattle: HOLDING_CATTLE
    })

    // Assert
    expect(result.movementTypeRows).toEqual([
      {
        key: { text: 'Movement type' },
        value: { text: 'Off movement' },
        actions: {
          items: [
            {
              href: `${REPORT_PATH}/movement-type?return=check`,
              text: 'Change',
              visuallyHiddenText: 'movement type'
            }
          ]
        }
      }
    ])
  })

  test('backs to movement-details', () => {
    // Act
    const result = buildViewModel({
      request: { params },
      movementType: 'off',
      animals: [FIRST],
      holdingCattle: HOLDING_CATTLE
    })

    // Assert
    expect(result.backLinkHref).toBe(`${REPORT_PATH}/movement-details`)
  })
})
