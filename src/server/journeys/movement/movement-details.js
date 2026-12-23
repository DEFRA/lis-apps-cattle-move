/*
 * The rules for "Movement details": one animal of a movement, its movement
 * date and ear tag number. Pure functions, so the page can judge what was
 * posted and the summary and the declaration can judge the queued animals
 * again.
 */
import { isTooLongEarTagNumber, plainEarTag } from '@defra/lis-species-cattle'
import Joi from 'joi'

import { earTagNumberAnswer, REQUIRED } from './answer.js'
import { pastDate } from './date-answer.js'
import { ON_MOVEMENT } from './direction.js'

export const EAR_TAG_NUMBER = 'earTagNumber'
export const MOVEMENT_DATE = 'movementDate'

export const DUPLICATE = 'duplicate'
export const NOT_ON_HOLDING = 'notOnHolding'
export const ALREADY_ON_HOLDING = 'alreadyOnHolding'
export const NOT_REGISTERED = 'notRegistered'

const EARLIEST_MOVEMENT_DATE = '1/1/2025'

// The order the page asks for them, and so the order of its errors
const FIELD_ORDER = [MOVEMENT_DATE, EAR_TAG_NUMBER]

/**
 * @typedef {object} MovementDetails
 * @property {string} earTagNumber - as typed, trimmed
 * @property {string} movementDate - as typed, trimmed
 */

/**
 * @typedef {object} FieldError
 * @property {string} field - earTagNumber or movementDate
 * @property {string} code - the rule broken, which the page words
 */

/**
 * @typedef {object} AnimalContext
 * @property {string} direction - off or on
 * @property {{ earTagNumber: string }[]} holdingCattle - the holding's cattle
 * @property {string[]} registeredEarTags - those of the ear tags asked about
 *   that are an animal nationally
 */

/**
 * @typedef {object} StaleAnimal
 * @property {string} animalId
 * @property {string} earTagNumber
 * @property {string} code - the rule it breaks now
 */

/**
 * @param {string} earTagNumber
 * @returns {boolean} whether it may be looked up: given and not too long
 */
export function canLookUp(earTagNumber) {
  return Boolean(earTagNumber) && !isTooLongEarTagNumber(earTagNumber)
}

/**
 * @param {string[]} earTagNumbers
 * @returns {Set<string>} each in capitals with no spaces
 */
function plainSet(earTagNumbers) {
  return new Set(earTagNumbers.map((earTagNumber) => plainEarTag(earTagNumber)))
}

/**
 * @param {AnimalContext} context
 * @returns {(earTagNumber: string) => string | undefined} earTagProblem()
 *   for the context, with its lists read once, so judging many animals stays
 *   linear
 */
function problemFinder({ direction, holdingCattle, registeredEarTags }) {
  const onHolding = plainSet(
    holdingCattle.map(({ earTagNumber }) => earTagNumber)
  )
  const registered = plainSet(registeredEarTags)

  return (earTagNumber) => {
    const id = plainEarTag(earTagNumber)

    if (direction !== ON_MOVEMENT) {
      return onHolding.has(id) ? undefined : NOT_ON_HOLDING
    }

    if (onHolding.has(id)) {
      return ALREADY_ON_HOLDING
    }

    return registered.has(id) ? undefined : NOT_REGISTERED
  }
}

/**
 * Which animal may be moved: for an off movement one of the holding's
 * cattle, for an on movement an animal registered nationally that the
 * holding does not have. Ear tag numbers are compared however they are
 * spaced or cased.
 * @param {string} earTagNumber - given and not too long
 * @param {AnimalContext} context
 * @returns {string | undefined} the code of the rule it breaks, if any
 */
export function earTagProblem(earTagNumber, context) {
  return problemFinder(context)(earTagNumber)
}

/**
 * @param {string} earTagNumber - not blank
 * @param {object} helpers - Joi's, with in its context `queued` (a set of
 *   plain ear tags) and `problemOf` (from problemFinder())
 * @returns {string | object} the ear tag number, or the Joi error
 */
function checkMovedAnimal(earTagNumber, helpers) {
  const { queued, problemOf } = helpers.prefs.context

  if (queued.has(plainEarTag(earTagNumber))) {
    return helpers.message(DUPLICATE)
  }

  const problem = problemOf(earTagNumber)

  return problem ? helpers.message(problem) : earTagNumber
}

/**
 * One animal of a movement. Each rule's message is the code of its error,
 * which the page words in its messages.js.
 */
const movementDetailsSchema = Joi.object({
  [MOVEMENT_DATE]: pastDate(EARLIEST_MOVEMENT_DATE),
  [EAR_TAG_NUMBER]: earTagNumberAnswer(checkMovedAnimal)
})
  .unknown()
  .messages({
    'any.required': REQUIRED,
    'string.base': REQUIRED
  })

/**
 * @param {MovementDetails} details
 * @param {AnimalContext & { queuedEarTags: string[] }} context -
 *   queuedEarTags are the ear tags already in the movement, the animal being
 *   changed left out
 * @returns {FieldError[]} in page order, the date first, at most one per
 *   field; none when the animal can be saved
 */
export function validateMovementDetails(details, context) {
  const { error } = movementDetailsSchema.validate(details, {
    abortEarly: false,
    context: {
      queued: plainSet(context.queuedEarTags),
      problemOf: problemFinder(context)
    }
  })

  return (error?.details ?? [])
    .map(({ path: [field], message }) => ({ field, code: message }))
    .sort((a, b) => FIELD_ORDER.indexOf(a.field) - FIELD_ORDER.indexOf(b.field))
}

/**
 * @param {{ animalId: string, earTagNumber: string }[]} animals - the
 *   movement's queued animals
 * @param {AnimalContext} context
 * @returns {StaleAnimal[]} the animals that may not be moved now, in list
 *   order: the holding's cattle may have changed since they were entered
 */
export function staleAnimals(animals, context) {
  const problemOf = problemFinder(context)

  return animals.flatMap(({ animalId, earTagNumber }) => {
    const code = problemOf(earTagNumber)

    return code ? [{ animalId, earTagNumber, code }] : []
  })
}
