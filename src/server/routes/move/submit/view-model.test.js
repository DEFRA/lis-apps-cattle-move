import { buildViewModel } from './view-model.js'

const params = {
  cph: '22/001/0001',
  direction: 'off',
  submissionId: '7ZK-M3Q-A9D'
}
const REPORT_PATH = '/holdings/22/001/0001/cattle/move/off/7ZK-M3Q-A9D'

describe('submit view model', () => {
  test('titles the page Now submit your movement report', () => {
    // Act
    const result = buildViewModel({ request: { params } })

    // Assert
    expect(result.pageTitle).toBe('Now submit your movement report')
    expect(result.heading).toBe('Now submit your movement report')
    expect(result.formAction).toBe(`${REPORT_PATH}/submit`)
  })

  test('backs to the summary', () => {
    // Act
    const result = buildViewModel({ request: { params } })

    // Assert
    expect(result.backLinkHref).toBe(`${REPORT_PATH}/movement-summary`)
  })
})
