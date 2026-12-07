/*
 * The rules for "Movement details": the animals being moved, one row per
 * animal with its ear tag number and movement date. Pure functions, so the
 * page can check every row in one pass and re-render the rows as posted.
 */
import { isTooLongEarTagNumber, plainEarTag } from '@defra/lis-species-cattle'
import { differenceInCalendarDays } from 'date-fns'

import { toUkDate } from '#server/common/helpers/calendar-date.js'
import { parsedDate } from './date-answer.js'
import { ON_MOVEMENT } from './movement-type.js'

export const EAR_TAG_NUMBER = 'earTagNumber'
export const MOVEMENT_DATE = 'movementDate'

export const NO_ANIMALS = 'noAnimals'
export const REQUIRED = 'required'
export const TOO_LONG = 'tooLong'
export const DUPLICATE = 'duplicate'
export const NOT_ON_HOLDING = 'notOnHolding'
export const ALREADY_ON_HOLDING = 'alreadyOnHolding'
export const NOT_REGISTERED = 'notRegistered'
export const INVALID = 'invalid'
export const FUTURE = 'future'

/**
 * @typedef {object} Row
 * @property {string} earTagNumber - as typed, trimmed
 * @property {string} movementDate - as typed, trimmed
 */

/**
 * @typedef {object} RowError
 * @property {number} row - the animal's number on the page, from 1
 * @property {string} field - earTagNumber or movementDate
 * @property {string} code - the rule broken, which the page words
 */

/**
 * @typedef {object} MovementDetailsContext
 * @property {string} movementType - on or off
 * @property {{ earTagNumber: string }[]} holdingCattle - the holding's cattle
 * @property {string[]} registeredEarTags - those of the rows' ear tags that
 *   are an animal nationally
 */

/**
 * @param {string | string[] | undefined} value - one posted field: a form
 *   sends a lone value as a string
 * @returns {string[]} each value trimmed
 */
function postedList(value) {
  return [value ?? []].flat().map((item) => String(item).trim())
}

/**
 * @param {{ earTagNumber?: string | string[], movementDate?: string | string[] }} posted
 * @returns {Row[]} each ear tag with the date beside it; the shorter list is
 *   padded with blanks
 */
export function rowsFrom({ earTagNumber, movementDate }) {
  const earTagNumbers = postedList(earTagNumber)
  const movementDates = postedList(movementDate)
  const length = Math.max(earTagNumbers.length, movementDates.length)

  return Array.from({ length }, (_, index) => ({
    earTagNumber: earTagNumbers[index] ?? '',
    movementDate: movementDates[index] ?? ''
  }))
}

/**
 * @param {Row[]} rows
 * @returns {Row[]} without the rows with neither field, which are dropped
 *   silently
 */
export function withoutBlankRows(rows) {
  return rows.filter(
    ({ earTagNumber, movementDate }) => earTagNumber || movementDate
  )
}

/**
 * @param {string} earTagNumber
 * @returns {boolean} whether it may be looked up: given and not too long
 */
function canLookUp(earTagNumber) {
  return Boolean(earTagNumber) && !isTooLongEarTagNumber(earTagNumber)
}

/**
 * @param {Row[]} rows
 * @returns {string[]} the ear tags for the national lookup, in capitals with
 *   no spaces, each once
 */
export function earTagsToLookUp(rows) {
  return [
    ...new Set(
      rows
        .map(({ earTagNumber }) => earTagNumber)
        .filter(canLookUp)
        .map((earTag) => plainEarTag(earTag))
    )
  ]
}

/**
 * @param {string} earTagNumber
 * @param {Set<string>} earlier - the plain ear tags of the rows above
 * @param {MovementDetailsContext & { onHolding: Set<string>, registered: Set<string> }} context
 * @returns {string | undefined} the first rule the ear tag breaks
 */
function earTagError(earTagNumber, earlier, context) {
  if (!earTagNumber) {
    return REQUIRED
  }

  if (isTooLongEarTagNumber(earTagNumber)) {
    return TOO_LONG
  }

  const id = plainEarTag(earTagNumber)

  if (earlier.has(id)) {
    return DUPLICATE
  }

  if (context.movementType !== ON_MOVEMENT) {
    return context.onHolding.has(id) ? undefined : NOT_ON_HOLDING
  }

  if (context.onHolding.has(id)) {
    return ALREADY_ON_HOLDING
  }

  return context.registered.has(id) ? undefined : NOT_REGISTERED
}

/**
 * @param {string} movementDate
 * @returns {string | undefined} the first rule the date breaks: given, a
 *   real D/M/YYYY date, and today or before in UK time
 */
function movementDateError(movementDate) {
  if (!movementDate) {
    return REQUIRED
  }

  const date = parsedDate(movementDate)

  if (!date) {
    return INVALID
  }

  return differenceInCalendarDays(toUkDate(new Date()), date) < 0
    ? FUTURE
    : undefined
}

/**
 * Checks every row. Wholly blank rows are dropped first, so the animals are
 * numbered as the page shows them after a post.
 * @param {Row[]} rows
 * @param {MovementDetailsContext} context
 * @returns {RowError[]} in page order (animal 1's ear tag, its date, animal
 *   2's ...), at most one per field; none when the rows can be saved
 */
export function validateMovementDetails(rows, context) {
  const animals = withoutBlankRows(rows)

  if (animals.length === 0) {
    return [{ row: 1, field: EAR_TAG_NUMBER, code: NO_ANIMALS }]
  }

  const checks = {
    ...context,
    onHolding: new Set(
      context.holdingCattle.map(({ earTagNumber }) => plainEarTag(earTagNumber))
    ),
    registered: new Set(
      context.registeredEarTags.map((earTag) => plainEarTag(earTag))
    )
  }
  const earlier = new Set()

  return animals.flatMap(({ earTagNumber, movementDate }, index) => {
    const row = index + 1
    const earTagCode = earTagError(earTagNumber, earlier, checks)
    const dateCode = movementDateError(movementDate)

    if (earTagNumber) {
      earlier.add(plainEarTag(earTagNumber))
    }

    return [
      earTagCode && { row, field: EAR_TAG_NUMBER, code: earTagCode },
      dateCode && { row, field: MOVEMENT_DATE, code: dateCode }
    ].filter(Boolean)
  })
}
