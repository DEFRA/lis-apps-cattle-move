/*
 * The rules for "Movement details": the animals being moved, one row per
 * animal with its ear tag number and movement date. Pure functions, so the
 * page can check every row in one pass and re-render the rows as posted.
 */
import { isTooLongEarTagNumber, plainEarTag } from '@defra/lis-species-cattle'
import Joi from 'joi'

import { earTagNumberAnswer, REQUIRED } from './answer.js'
import { pastDate } from './date-answer.js'
import { ON_MOVEMENT } from './movement-type.js'

export const EAR_TAG_NUMBER = 'earTagNumber'
export const MOVEMENT_DATE = 'movementDate'

export const NO_ANIMALS = 'noAnimals'
export const DUPLICATE = 'duplicate'
export const NOT_ON_HOLDING = 'notOnHolding'
export const ALREADY_ON_HOLDING = 'alreadyOnHolding'
export const NOT_REGISTERED = 'notRegistered'

const EARLIEST_MOVEMENT_DATE = '1/1/2025'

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
 * @param {Row[]} rows - rows that passed validation
 * @returns {Row[]} the rows as they are held: each ear tag number in capitals
 *   with no spaces, however it was typed (validation refuses a blank one and
 *   one that is too long)
 */
export function asHeldRows(rows) {
  return rows.map((row) => ({
    ...row,
    earTagNumber: plainEarTag(row.earTagNumber)
  }))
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
 * Which animal a row may name: not one of a row above, and for an off
 * movement one of the holding's cattle, for an on movement an animal
 * registered nationally that the holding does not have. Ear tag numbers are
 * compared however they are spaced or cased.
 * @param {string} earTagNumber - not blank
 * @param {object} helpers - Joi's, with in its context `movementType`,
 *   `earTags` (every row's plain ear tag, in page order), `onHolding` and
 *   `registered` (sets of plain ear tags)
 * @returns {string | object} the ear tag number, or the Joi error
 */
function checkMovedAnimal(earTagNumber, helpers) {
  /** @type {{ movementType: string, earTags: string[], onHolding: Set<string>, registered: Set<string> }} */
  const { movementType, earTags, onHolding, registered } = helpers.prefs.context
  const [row] = helpers.state.path
  const id = plainEarTag(earTagNumber)

  if (earTags.indexOf(id) < row) {
    return helpers.message(DUPLICATE)
  }

  if (movementType !== ON_MOVEMENT) {
    return onHolding.has(id) ? earTagNumber : helpers.message(NOT_ON_HOLDING)
  }

  if (onHolding.has(id)) {
    return helpers.message(ALREADY_ON_HOLDING)
  }

  return registered.has(id) ? earTagNumber : helpers.message(NOT_REGISTERED)
}

/**
 * The animals of a movement, at least one. Each rule's message is the code
 * of its error, which the page words in its messages.js. Validate it with,
 * as context, what checkMovedAnimal() reads.
 */
const movementDetailsSchema = Joi.array()
  .items(
    Joi.object({
      [EAR_TAG_NUMBER]: earTagNumberAnswer(checkMovedAnimal),
      [MOVEMENT_DATE]: pastDate(EARLIEST_MOVEMENT_DATE)
    }).unknown()
  )
  .min(1)
  .messages({
    'any.required': REQUIRED,
    'string.base': REQUIRED,
    'array.min': NO_ANIMALS
  })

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
  const { error } = movementDetailsSchema.validate(animals, {
    abortEarly: false,
    context: {
      movementType: context.movementType,
      earTags: animals.map(({ earTagNumber }) =>
        plainEarTag(earTagNumber ?? '')
      ),
      onHolding: new Set(
        context.holdingCattle.map(({ earTagNumber }) =>
          plainEarTag(earTagNumber)
        )
      ),
      registered: new Set(
        context.registeredEarTags.map((earTag) => plainEarTag(earTag))
      )
    }
  })

  // No animals at all is an error of the list, shown on animal 1's ear tag
  return (error?.details ?? []).map(
    ({ path: [index = 0, field = EAR_TAG_NUMBER], message }) => ({
      row: index + 1,
      field,
      code: message
    })
  )
}
