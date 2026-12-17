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
import { submissions } from '#server/services/be4fe/client.js'

/** @import Boom from '@hapi/boom' */
/** @import { ReportKey } from '#server/services/be4fe/client.js' */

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
 * @param {ReportKey} key
 * @returns {Promise<string[]>} the ids of the report's animals, in order
 * @throws {Boom.Boom} not found, for a report the BE4FE does not hold under
 *   the holding
 */
async function animalIdsOf(key) {
  const { animals } = await submissions.getSubmission(key)

  return animals.map(({ animalId }) => animalId)
}

/**
 * @param {ReportKey} key
 * @returns {Promise<HeldAnimal[]>} the report's animals, in order
 * @throws {Boom.Boom} not found, for a report the BE4FE does not hold under
 *   the holding
 */
export async function getAnimals(key) {
  const ids = await animalIdsOf(key)

  // Reads may overlap; only writes must not
  return Promise.all(
    ids.map(async (animalId) => {
      const { data } = await submissions.getAnimal({ ...key, animalId })

      return fromDataItems(animalId, data)
    })
  )
}

/**
 * Makes the report's animals exactly these, in this order. The BE4FE lists
 * an animal where it was first saved, so the animals from the first one out
 * of place on are taken out and saved again in order.
 * @param {ReportKey & { animals: DraftMovement[] }} rows
 * @returns {Promise<void>}
 * @throws {Boom.Boom} not found, for a report the BE4FE does not hold under
 *   the holding
 */
export async function replaceAnimals({ animals, ...key }) {
  const held = await animalIdsOf(key)
  const wanted = animals.map((animal) => ({
    ...animal,
    animalId: plainEarTag(animal.earTagNumber)
  }))
  const firstOutOfPlace = wanted.findIndex(
    ({ animalId }, index) => held[index] !== animalId
  )
  const inPlace = firstOutOfPlace === -1 ? wanted.length : firstOutOfPlace

  // One write after another: the BE4FE turns away a write to a submission
  // that overlaps another
  for (const animalId of held.slice(inPlace)) {
    await submissions.removeAnimal({ ...key, animalId })
  }

  for (const animal of wanted) {
    await submissions.saveAnimal({
      ...key,
      animalId: animal.animalId,
      status: COMPLETE_STATUS,
      data: toDataItems(animal)
    })
  }
}

/**
 * Takes the animal out of the report; one it does not have is no error.
 * @param {ReportKey & { animalId: string }} animal
 * @returns {Promise<void>}
 * @throws {Boom.Boom} not found, for a report the BE4FE does not hold under
 *   the holding
 */
export async function removeAnimal({ animalId, ...key }) {
  await submissions.removeAnimal({ ...key, animalId: plainEarTag(animalId) })
}
