import { PERMISSIONS } from '@defra/lis-hubs-infra-access/authorization'

import { demandMoveAccess } from './holding-access.js'

const NOT_FOUND = 404
const CPH = '22/001/0001'
const h = { continue: Symbol('continue') }

/**
 * @param {string[]} permissions - granted on the holding
 * @param {string} [caller] - the hub that made the request
 * @returns {object} a request for a movement page of the holding
 */
function requestFor(permissions, caller = 'lis-hubs-front-office') {
  return {
    params: { cph: CPH },
    auth: {
      credentials: {
        caller,
        user: {
          sub: 'keeper',
          statements: [{ role: 'lis-role-test', cphs: [CPH], permissions }]
        }
      }
    }
  }
}

describe('demandMoveAccess', () => {
  test('continues for a keeper with cattle-move write on the holding', () => {
    // Arrange
    const request = requestFor([PERMISSIONS.cattleMoveWrite])

    // Act
    const result = demandMoveAccess(request, h)

    // Assert
    expect(result).toBe(h.continue)
  })

  test('continues for cattle-move admin', () => {
    // Arrange
    const request = requestFor([PERMISSIONS.cattleMoveAdmin])

    // Act
    const result = demandMoveAccess(request, h)

    // Assert
    expect(result).toBe(h.continue)
  })

  test('answers 404 without write on the holding', () => {
    // Arrange
    const request = requestFor([PERMISSIONS.cattleMoveRead])

    // Act
    const result = demandMoveAccess(request, h)

    // Assert
    expect(result.output.statusCode).toBe(NOT_FOUND)
  })

  test('answers 404 to the back-office hub', () => {
    // Arrange
    const request = requestFor(
      [PERMISSIONS.cattleMoveWrite],
      'lis-hubs-back-office'
    )

    // Act
    const result = demandMoveAccess(request, h)

    // Assert
    expect(result.output.statusCode).toBe(NOT_FOUND)
  })
})
