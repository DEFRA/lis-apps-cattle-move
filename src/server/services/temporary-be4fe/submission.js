/*
 * TEMPORARY, until the cattle-move backend-for-frontend (BE4FE) exists:
 * a holding's movement report (its "submission"), shaped as the BE4FE's
 * submission client so that client can take its place.
 */
import { randomInt } from 'node:crypto'

import Boom from '@hapi/boom'

import { DRAFT_STATUS, holdReport, reportAt, unsentReportOf } from './store.js'

/** @import { HoldingKey, ReportKey } from './store.js' */

// The status of a submission that has been sent
export const SUBMITTED_STATUS = 'SUBMITTED'

// The BE4FE's id format, as cattle-register's: three groups of three
// Crockford base32 characters
const ID_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
const ID_GROUPS = 3
const ID_GROUP_LENGTH = 3

/**
 * @returns {string} a new submission id, e.g. 7ZK-M3Q-A9D
 */
function newSubmissionId() {
  return Array.from({ length: ID_GROUPS }, () =>
    Array.from(
      { length: ID_GROUP_LENGTH },
      () => ID_ALPHABET[randomInt(ID_ALPHABET.length)]
    ).join('')
  ).join('-')
}

/**
 * Starts the holding's movement report, or continues the one it has not
 * sent.
 * @param {HoldingKey} holding
 * @returns {Promise<{ submissionId: string }>}
 */
export async function startReport({ cph }) {
  const unsent = unsentReportOf({ cph })

  if (unsent) {
    return { submissionId: unsent.submissionId }
  }

  const submissionId = newSubmissionId()
  holdReport({ cph, submissionId, status: DRAFT_STATUS, animals: [] })

  return { submissionId }
}

/**
 * @param {ReportKey} key
 * @returns {Promise<{ submissionId: string, status: string, movementType?: 'on' | 'off', animals: { animalId: string }[] }>}
 *   the report, its movement type if chosen, and its animals in order
 * @throws {Boom.Boom} not found, for a report the holding does not have
 */
export async function getSubmission(key) {
  const { submissionId, status, movementType, animals } = reportAt(key)

  return {
    submissionId,
    status,
    movementType,
    animals: animals.map(({ animalId }) => ({ animalId }))
  }
}

/**
 * Sets the report's movement type, keeping its animals.
 * @param {ReportKey & { movementType: 'on' | 'off' }} answer
 * @returns {Promise<void>}
 * @throws {Boom.Boom} not found, for a report the holding does not have;
 *   conflict, for one already sent
 */
export async function saveMovementType({ movementType, ...key }) {
  const report = reportAt(key)

  if (report.status === SUBMITTED_STATUS) {
    throw Boom.conflict('The movement report has been sent')
  }

  report.movementType = movementType
}

/**
 * Sends the report. A report already sent is left as it is. The holding's
 * cattle are not changed.
 * @param {ReportKey} key
 * @returns {Promise<void>}
 * @throws {Boom.Boom} not found, for a report the holding does not have
 */
export async function submitReport(key) {
  reportAt(key).status = SUBMITTED_STATUS
}
