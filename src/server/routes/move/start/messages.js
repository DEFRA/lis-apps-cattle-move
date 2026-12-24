/** @import { Direction } from '#server/journeys/movement/direction.js' */

const MESSAGES = {
  off: {
    startOrContinue: {
      required:
        'Select if you want to start a new off-movement report or continue your draft off-movement report'
    }
  },
  on: {
    startOrContinue: {
      required:
        'Select if you want to start a new on-movement report or continue your draft on-movement report'
    }
  }
}

/**
 * The text shown to the user for a validation result. Throws on an unknown
 * direction, field or code so a new rule cannot reach the page without
 * wording.
 * @param {{ field: string, code: string }} result
 * @param {Direction} direction
 * @returns {string}
 */
export function getMessage({ field, code }, direction) {
  if (
    !Object.hasOwn(MESSAGES, direction) ||
    !Object.hasOwn(MESSAGES[direction], field) ||
    !Object.hasOwn(MESSAGES[direction][field], code)
  ) {
    throw new Error(`No message for ${direction} ${field} ${code}`)
  }

  return MESSAGES[direction][field][code]
}
