/*
 * The animals of a holding's movement report, as the cattle-move BE4FE holds
 * them: each a list of data items, one per answer. Only this file translates
 * between those and the pages' rows. An animal's id is its ear tag number
 * without spaces.
 */
import { format, isValid, parse } from 'date-fns'

import {
  DATE_FORMAT,
  ISO_DATE_FORMAT
} from '#server/common/helpers/calendar-date.js'
import { plainEarTag } from '@defra/lis-species-cattle'
import { submissionsFor } from '#server/services/be4fe/client.js'

/** @import Boom from '@hapi/boom' */
/** @import { AnimalKey, ReportKey } from '#server/services/be4fe/client.js' */

/**
 * @typedef {object} HeldAnimal - an animal of a movement report
 * @property {string} animalId - its ear tag number in capitals with no
 *   spaces
 * @property {string} earTagNumber - in capitals with no spaces
 * @property {string} movementDate - D/M/YYYY
 */

/**
 * @typedef {object} DraftMovement - an animal as the keeper gives it
 * @property {string} earTagNumber - in capitals with no spaces
 * @property {string} movementDate - D/M/YYYY, as typed
 */

// The data item keys the BE4FE reads when it sends the report
const EAR_TAG_NUMBER = 'earTagNumber'
const MOVEMENT_DATE = 'movementDate'
// An animal is only saved once its row passes validation
const COMPLETE_STATUS = 'COMPLETE'
const STRING_TYPE = 'STRING'
const DATE_TYPE = 'DATEONLY'

/**
 * @param {string | null | undefined} value - a date in one form
 * @param {string} from - the form it is in
 * @param {string} to - the form to give it in
 * @returns {string} the date in the other form; a value that is not a date
 *   in the first is given as it is
 */
function dateIn(value, from, to) {
  const date = parse(value ?? '', from, new Date())

  return isValid(date) ? format(date, to) : (value ?? '')
}

/**
 * @param {DraftMovement} animal
 * @returns {{ key: string, value: string, type: string }[]} the animal's
 *   data items, its movement date as an ISO date
 */
function toDataItems({ earTagNumber, movementDate }) {
  return [
    { key: EAR_TAG_NUMBER, value: earTagNumber, type: STRING_TYPE },
    {
      key: MOVEMENT_DATE,
      value: dateIn(movementDate, DATE_FORMAT, ISO_DATE_FORMAT),
      type: DATE_TYPE
    }
  ]
}

/**
 * @param {string} animalId
 * @param {{ key: string, value: string | null }[]} data
 * @returns {HeldAnimal}
 */
function fromDataItems(animalId, data) {
  const answer = (key) => data.find((item) => item.key === key)?.value

  return {
    animalId,
    earTagNumber: answer(EAR_TAG_NUMBER) ?? animalId,
    movementDate: dateIn(answer(MOVEMENT_DATE), ISO_DATE_FORMAT, DATE_FORMAT)
  }
}

/**
 * @param {AnimalKey} key
 * @returns {Promise<HeldAnimal>} the animal of the report
 * @throws {Boom.Boom} not found, for an animal the BE4FE does not hold in
 *   the report
 */
export async function getAnimal({ direction, ...key }) {
  const { data } = await submissionsFor(direction).getAnimal(key)

  return fromDataItems(key.animalId, data)
}

/**
 * @param {ReportKey} key
 * @returns {Promise<HeldAnimal[]>} the report's animals, in the BE4FE's
 *   order
 * @throws {Boom.Boom} not found, for a report the BE4FE does not hold under
 *   the holding in the direction
 */
export async function getAnimals({ direction, ...key }) {
  const submissions = submissionsFor(direction)
  const { animals } = await submissions.getSubmission(key)

  // Reads may overlap; only writes must not
  return Promise.all(
    animals.map(async ({ animalId }) => {
      const { data } = await submissions.getAnimal({ ...key, animalId })

      return fromDataItems(animalId, data)
    })
  )
}

/**
 * Saves the animal under its ear tag. An animal saved before under another
 * ear tag is taken out from under the old one, so a changed ear tag moves
 * the animal rather than adding another.
 * @param {ReportKey & { animalId?: string, animal: DraftMovement }} save -
 *   animalId is the id the animal was saved under before, if it was
 * @returns {Promise<{ animalId: string }>} the id it is saved under now
 * @throws {Boom.Boom} not found, for a report the BE4FE does not hold under
 *   the holding in the direction
 */
export async function saveAnimal({
  cph,
  direction,
  submissionId,
  animalId,
  animal
}) {
  const savedId = plainEarTag(animal.earTagNumber)

  await submissionsFor(direction).saveAnimal({
    cph,
    submissionId,
    animalId: savedId,
    previousAnimalId: animalId && plainEarTag(animalId),
    status: COMPLETE_STATUS,
    data: toDataItems(animal)
  })

  return { animalId: savedId }
}

/**
 * Takes the animal out of the report; one it does not have is no error.
 * @param {AnimalKey} animal
 * @returns {Promise<void>}
 * @throws {Boom.Boom} not found, for a report the BE4FE does not hold under
 *   the holding in the direction
 */
export async function removeAnimal({ direction, animalId, ...key }) {
  await submissionsFor(direction).removeAnimal({
    ...key,
    animalId: plainEarTag(animalId)
  })
}
