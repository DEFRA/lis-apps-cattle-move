import { format } from 'date-fns'

import { parsedDate } from '#server/journeys/movement/date-answer.js'

export const LONG_DATE = 'd MMMM yyyy'

/**
 * @param {string} value - a date as typed, D/M/YYYY
 * @returns {string} the date written out; as typed, should it not parse
 */
export function longMovementDate(value) {
  const date = parsedDate(value)

  return date ? format(date, LONG_DATE) : value
}
