import { format } from 'date-fns'
import { plainEarTag } from '@defra/lis-species-cattle'

import { DATE_FORMAT, toUkDate } from '#server/common/helpers/calendar-date.js'
import {
  EAR_TAG_NUMBER,
  MOVEMENT_DATE
} from '#server/journeys/movement/movement-details.js'
import { OFF_MOVEMENT } from '#server/journeys/movement/movement-type.js'
import { backLinkPath, keepReturn } from '../check-return.js'
import { echoed } from '../form-limits.js'
import {
  MOVEMENT_DETAILS_PAGE,
  MOVEMENT_TYPE_PAGE,
  reportPagePath
} from '../paths.js'
import { getMessage } from './messages.js'

/** @import { HoldingAnimal } from '#server/services/temporary-be4fe/holdings.js' */
/** @import { Row, RowError } from '#server/journeys/movement/movement-details.js' */

const PAGE_TITLE = 'Movement details'

/**
 * @param {number} number - the animal's number, from 1
 * @param {number} count - how many animals the page shows
 * @returns {string} "animal 1" for a lone animal, otherwise "animal N of M"
 *   (Q22)
 */
function animalName(number, count) {
  return count === 1 ? `animal ${number}` : `animal ${number} of ${count}`
}

/**
 * @param {Row[]} rows
 * @returns {Map<string, number>} how many rows hold each plain ear tag
 */
function countEarTags(rows) {
  const counts = new Map()

  for (const { earTagNumber } of rows) {
    const plain = plainEarTag(earTagNumber)
    counts.set(plain, (counts.get(plain) ?? 0) + 1)
  }

  return counts
}

/**
 * @param {Row} row - the row to suggest for
 * @param {Map<string, number>} rowCounts - from countEarTags() of every row
 * @param {HoldingAnimal[]} holdingCattle
 * @returns {string[]} the holding's cattle's ear tags less those typed in the
 *   other rows (Q24, Q38). Counting once per render keeps the cost linear in
 *   rows (Q49).
 */
function suggestionsFor(row, rowCounts, holdingCattle) {
  const own = plainEarTag(row.earTagNumber)
  const inOtherRows = (plain) =>
    (rowCounts.get(plain) ?? 0) - (plain === own ? 1 : 0) > 0

  return holdingCattle
    .map(({ earTagNumber }) => earTagNumber)
    .filter((earTagNumber) => !inOtherRows(plainEarTag(earTagNumber)))
}

/**
 * @param {string} formAction - the page's own address
 * @param {number} number - the animal to open the re-rendered page at
 * @returns {string} the address with the animal's group as its fragment, so
 *   the page re-rendered after an add or a remove opens there (Q48)
 */
function atAnimal(formAction, number) {
  return `${formAction}#animal-${number}`
}

/**
 * @param {object} options
 * @param {object} options.request
 * @param {string} options.movementType - on or off
 * @param {Row[]} options.rows - the animals to show, at least one
 * @param {HoldingAnimal[]} options.holdingCattle
 * @param {RowError[]} [options.errors]
 * @returns {object} the movement details view model
 */
export function buildViewModel({
  request,
  movementType,
  rows,
  holdingCattle,
  errors = []
}) {
  const { cph, submissionId } = request.params
  const isOffMovement = movementType === OFF_MOVEMENT
  const formAction = keepReturn(
    request,
    reportPagePath(cph, submissionId, MOVEMENT_DETAILS_PAGE)
  )
  const rowCounts = isOffMovement ? countEarTags(rows) : undefined
  const messageFor = (row, fieldName) => {
    const error = errors.find(
      (each) => each.row === row && each.field === fieldName
    )

    return error && { text: getMessage(error.field, error.code, error.row) }
  }
  const field = (name, number, value) => ({
    id: `${name}-${number}`,
    value: echoed(value),
    errorMessage: messageFor(number, name)
  })

  return {
    pageTitle: errors.length ? `Error: ${PAGE_TITLE}` : PAGE_TITLE,
    heading: PAGE_TITLE,
    backLinkHref: backLinkPath(
      request,
      reportPagePath(cph, submissionId, MOVEMENT_TYPE_PAGE)
    ),
    formAction,
    addAction: atAnimal(formAction, rows.length + 1),
    isOnMovement: !isOffMovement,
    showNoCattle: isOffMovement && holdingCattle.length === 0,
    maxDate: format(toUkDate(new Date()), DATE_FORMAT),
    errorList: errors.map((error) => ({
      text: getMessage(error.field, error.code, error.row),
      href: `#${error.field}-${error.row}`
    })),
    animals: rows.map((row, index) => {
      const number = index + 1
      const name = animalName(number, rows.length)

      return {
        number,
        id: `animal-${number}`,
        legend: name.replace(/^a/, 'A'),
        canRemove: rows.length > 1,
        removeLabel: name,
        removeAction: atAnimal(formAction, Math.max(number - 1, 1)),
        earTagNumber: field(EAR_TAG_NUMBER, number, row.earTagNumber),
        movementDate: field(MOVEMENT_DATE, number, row.movementDate),
        earTagItems: isOffMovement
          ? suggestionsFor(row, rowCounts, holdingCattle)
          : []
      }
    })
  }
}
