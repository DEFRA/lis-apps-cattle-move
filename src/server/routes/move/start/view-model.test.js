import { buildViewModel } from './view-model.js'

const requestFor = (direction) => ({
  params: { cph: '22/001/0001', direction }
})
const draft = {
  submissionId: '7ZK-M3Q-A9D',
  createdDate: '2026-11-13T10:00:00Z',
  animals: [{ animalId: 'UK200000000001', status: 'COMPLETE' }]
}
const noneChosen = [{ field: 'startOrContinue', code: 'required' }]

describe('buildViewModel()', () => {
  test('it names the off-movement in the title, heading, notice and options', () => {
    // Act
    const result = buildViewModel({ request: requestFor('off'), draft })

    // Assert
    expect(result).toMatchObject({
      pageTitle: 'Start or continue off-movement report',
      heading: 'Start or continue off-movement report',
      notice:
        'If you start a new off-movement report, your previous draft will be deleted.',
      startNewLabel: 'Start new off-movement',
      continueLabel: 'Continue draft off-movement',
      values: { startOrContinue: '' },
      errorList: [],
      fieldErrors: {}
    })
  })

  test('it names the on-movement in the title, heading, notice and options', () => {
    // Act
    const result = buildViewModel({ request: requestFor('on'), draft })

    // Assert
    expect(result).toMatchObject({
      pageTitle: 'Start or continue on-movement report',
      heading: 'Start or continue on-movement report',
      notice:
        'If you start a new on-movement report, your previous draft will be deleted.',
      startNewLabel: 'Start new on-movement',
      continueLabel: 'Continue draft on-movement',
      values: { startOrContinue: '' },
      errorList: [],
      fieldErrors: {}
    })
  })

  test('it puts Error: before the title when there are errors', () => {
    // Act
    const result = buildViewModel({
      request: requestFor('off'),
      draft,
      errors: noneChosen
    })

    // Assert
    expect(result.pageTitle).toBe(
      'Error: Start or continue off-movement report'
    )
    expect(result.heading).toBe('Start or continue off-movement report')
  })

  test.each([
    ['2026-06-30T23:30:00Z', 'Date started: 1 Jul 2026'],
    ['2026-11-13T10:00:00Z', 'Date started: 13 Nov 2026']
  ])(
    'it shows the date the draft was started (%s) on the UK clock as d MMM yyyy',
    (createdDate, expected) => {
      // Act
      const result = buildViewModel({
        request: requestFor('off'),
        draft: { ...draft, createdDate }
      })

      // Assert
      expect(result.dateStartedHint).toBe(expected)
    }
  )

  test('its Back link is the holding overview', () => {
    // Act
    const result = buildViewModel({ request: requestFor('off'), draft })

    // Assert
    expect(result.backLinkHref).toBe('/holdings/22/001/0001')
  })

  test.each(['off', 'on'])(
    "its form posts to the %s-movement's entry address",
    (direction) => {
      // Act
      const result = buildViewModel({ request: requestFor(direction), draft })

      // Assert
      expect(result.formAction).toBe(
        `/holdings/22/001/0001/cattle/move/${direction}`
      )
    }
  )

  test('it links the error to the first radio', () => {
    // Arrange
    const text =
      'Select if you want to start a new on-movement report or continue your draft on-movement report'

    // Act
    const result = buildViewModel({
      request: requestFor('on'),
      draft,
      errors: noneChosen
    })

    // Assert
    expect(result.errorList).toEqual([{ text, href: '#startOrContinue' }])
    expect(result.fieldErrors).toEqual({ startOrContinue: { text } })
  })

  test.each([
    [
      'off',
      'startOrContinue',
      'required',
      'Select if you want to start a new off-movement report or continue your draft off-movement report'
    ],
    [
      'on',
      'startOrContinue',
      'required',
      'Select if you want to start a new on-movement report or continue your draft on-movement report'
    ]
  ])('it words the %s-movement %s %s', (direction, field, code, expected) => {
    // Arrange
    const errors = [{ field, code }]

    // Act
    const result = buildViewModel({
      request: requestFor(direction),
      draft,
      errors
    })

    // Assert
    expect(result.errorList.map(({ text }) => text)).toEqual([expected])
    expect(result.fieldErrors).toEqual({ [field]: { text: expected } })
  })

  test.each([
    ['an unknown field', 'off', 'nothing', 'required', 'nothing.required'],
    [
      'an unknown code',
      'on',
      'startOrContinue',
      'unknown',
      'startOrContinueOn.unknown'
    ],
    [
      'an inherited property name',
      'off',
      'startOrContinue',
      'toString',
      'startOrContinueOff.toString'
    ]
  ])('it throws for %s', (_description, direction, field, code, key) => {
    // Arrange
    const errors = [{ field, code }]
    let error

    // Act
    try {
      buildViewModel({ request: requestFor(direction), draft, errors })
    } catch (e) {
      error = e
    }

    // Assert
    expect(error).toBeInstanceOf(Error)
    expect(error.message).toBe(`No copy for cattle.move.error.${key}`)
  })
})
