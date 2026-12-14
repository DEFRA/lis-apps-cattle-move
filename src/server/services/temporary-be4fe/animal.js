/*
 * TEMPORARY, until the cattle-move backend-for-frontend (BE4FE) exists:
 * the animals of a holding's movement report, shaped as the BE4FE's animal
 * client so that client can take its place. An animal's id is its ear tag
 * number without spaces.
 */
import Boom from '@hapi/boom'

import { plainEarTag } from '@defra/lis-species-cattle'

import { reportAt } from './store.js'
import { SUBMITTED_STATUS } from './submission.js'

/** @import { HeldAnimal, Report, ReportKey } from './store.js' */

/**
 * @typedef {object} DraftMovement - an animal as the keeper gives it
 * @property {string} earTagNumber - in capitals with no spaces
 * @property {string} movementDate - D/M/YYYY, as typed
 */

/**
 * @param {ReportKey} key
 * @returns {Report} the report, to be changed
 * @throws {Boom.Boom} not found, for a report the holding does not have;
 *   conflict, for one already sent, which is finished
 */
function unsentReportAt(key) {
  const report = reportAt(key)

  if (report.status === SUBMITTED_STATUS) {
    throw Boom.conflict('The movement report has been sent')
  }

  return report
}

/**
 * @param {ReportKey} key
 * @returns {Promise<HeldAnimal[]>} the report's animals, in order
 * @throws {Boom.Boom} not found, for a report the holding does not have
 */
export async function getAnimals(key) {
  return reportAt(key).animals.map((animal) => ({ ...animal }))
}

/**
 * Makes the report's animals exactly these, in this order.
 * @param {ReportKey & { animals: DraftMovement[] }} rows
 * @returns {Promise<void>}
 * @throws {Boom.Boom} not found, for a report the holding does not have;
 *   conflict, for one already sent
 */
export async function replaceAnimals({ animals, ...key }) {
  unsentReportAt(key).animals = animals.map(
    ({ earTagNumber, movementDate }) => ({
      animalId: plainEarTag(earTagNumber),
      earTagNumber,
      movementDate
    })
  )
}

/**
 * Takes the animal out of the report; one it does not have is no error.
 * @param {ReportKey & { animalId: string }} animal
 * @returns {Promise<void>}
 * @throws {Boom.Boom} not found, for a report the holding does not have;
 *   conflict, for one already sent
 */
export async function removeAnimal({ animalId, ...key }) {
  const report = unsentReportAt(key)
  const removed = plainEarTag(animalId)

  report.animals = report.animals.filter((held) => held.animalId !== removed)
}
