/*
 * A holding's movement report (its "submission"), as the cattle-move BE4FE
 * holds it. Its movement type is one of the report's own properties; the
 * BE4FE sends it to the cattle API as the move's direction.
 */
import {
  be4fe,
  reportPath,
  reportPropertiesPath,
  submissions
} from './client.js'

/** @import Boom from '@hapi/boom' */
/** @import { HoldingKey, ReportKey } from './client.js' */

export { SUBMITTED_STATUS } from '@defra/lis-hubs-infra-core'

// The report property the BE4FE reads as the move's direction
const MOVEMENT_TYPE = 'movementType'
const STRING_TYPE = 'STRING'

/**
 * Starts the holding's movement report, or continues the one it has not
 * sent.
 * @param {HoldingKey} holding
 * @returns {Promise<{ submissionId: string }>}
 */
export async function startReport({ cph }) {
  const { submissionId } = await submissions.startSubmission({ cph })

  return { submissionId }
}

/**
 * @param {ReportKey} key
 * @returns {Promise<{ submissionId: string, status: string, movementType?: 'on' | 'off', animals: { animalId: string }[] }>}
 *   the report, its movement type if chosen, and its animals in order
 * @throws {Boom.Boom} not found, for a report the BE4FE does not hold under
 *   the holding
 */
export async function getSubmission(key) {
  // Not the shared client's getSubmission, which leaves out the report's
  // properties
  const { payload } = await be4fe.get(reportPath(key))
  const movementType = (payload.properties ?? []).find(
    (property) => property.key === MOVEMENT_TYPE
  )?.value

  return {
    submissionId: payload['submission-id'],
    status: payload.status,
    ...(movementType && { movementType }),
    animals: (payload.animals ?? []).map((animal) => ({
      animalId: animal['animal-id']
    }))
  }
}

/**
 * Sets the report's movement type, keeping its animals.
 * @param {ReportKey & { movementType: 'on' | 'off' }} answer
 * @returns {Promise<void>}
 * @throws {Boom.Boom} not found, for a report the BE4FE does not hold under
 *   the holding
 */
export async function saveMovementType({ movementType, ...key }) {
  await be4fe.post(reportPropertiesPath(key), {
    properties: [{ key: MOVEMENT_TYPE, value: movementType, type: STRING_TYPE }]
  })
}

/**
 * Sends the report: the BE4FE passes it to the cattle API, and keeps it
 * unsent if it cannot.
 * @param {ReportKey} key
 * @returns {Promise<void>}
 * @throws {Boom.Boom} not found, for a report the BE4FE does not hold under
 *   the holding
 */
export async function submitReport(key) {
  await submissions.submit(key)
}
