/*
 * A holding's movement report (its "submission") in one direction, as the
 * cattle-move BE4FE holds it. The BE4FE serves each direction's reports
 * under its own path, and sends a report to the cattle API as a move in
 * that direction.
 */
import { submissionsFor } from './client.js'

/** @import Boom from '@hapi/boom' */
/** @import { MovementKey, ReportKey } from './client.js' */

export { SUBMITTED_STATUS } from '@defra/lis-hubs-infra-core'

/**
 * Starts the holding's movement report in the direction, or continues the
 * one it has not sent.
 * @param {MovementKey} movement
 * @returns {Promise<{ submissionId: string, animals: { animalId: string, status: string }[] }>}
 *   the report's id and its animals in order
 * @throws {Boom.Boom} not found, for a direction that is not off or on
 */
export async function startReport({ cph, direction }) {
  const { submissionId, animals } = await submissionsFor(
    direction
  ).startSubmission({ cph })

  return { submissionId, animals }
}

/**
 * @param {ReportKey} key
 * @returns {Promise<{ submissionId: string, status: string, animals: { animalId: string, status: string }[] }>}
 *   the report and its animals in order
 * @throws {Boom.Boom} not found, for a report the BE4FE does not hold under
 *   the holding in the direction
 */
export async function getSubmission({ direction, ...key }) {
  return submissionsFor(direction).getSubmission(key)
}

/**
 * Sends the report: the BE4FE passes it to the cattle API, and keeps it
 * unsent if it cannot.
 * @param {ReportKey} key
 * @returns {Promise<void>}
 * @throws {Boom.Boom} not found, for a report the BE4FE does not hold under
 *   the holding in the direction
 */
export async function submitReport({ direction, ...key }) {
  await submissionsFor(direction).submit(key)
}
