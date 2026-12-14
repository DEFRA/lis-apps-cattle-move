/*
 * TEMPORARY, until the cattle-move backend-for-frontend (BE4FE) exists:
 * each holding's movement reports (each a "submission") and the animals in
 * them, held in this process's memory as the BE4FE would hold them. A
 * holding has at most one unsent report. They are lost on a restart and are
 * not shared between instances.
 */
import Boom from '@hapi/boom'

/**
 * @typedef {object} HoldingKey - a holding
 * @property {string} cph - the holding, as 12/345/6789
 */

/**
 * @typedef {object} ReportKey - one of a holding's movement reports
 * @property {string} cph - the holding, as 12/345/6789
 * @property {string} submissionId
 */

/**
 * @typedef {object} HeldAnimal - an animal of a movement report
 * @property {string} animalId - its ear tag number in capitals with no
 *   spaces
 * @property {string} earTagNumber - in capitals with no spaces
 * @property {string} movementDate - D/M/YYYY, as typed
 */

/**
 * @typedef {object} Report - a movement report as it is held
 * @property {string} cph
 * @property {string} submissionId
 * @property {string} status - DRAFT, or SUBMITTED once sent
 * @property {'on' | 'off'} [movementType] - absent until it is chosen
 * @property {HeldAnimal[]} animals - in the order they were given
 */

export const DRAFT_STATUS = 'DRAFT'

/** @type {Map<string, Report>} */
const reports = new Map()

/**
 * @param {ReportKey} key
 * @returns {string} where the report is held; the id is read whatever its
 *   case, as the BE4FE's are
 */
function storeKey({ cph, submissionId }) {
  return JSON.stringify([cph, submissionId.toUpperCase()])
}

/**
 * @param {Report} report
 * @returns {void}
 */
export function holdReport(report) {
  reports.set(storeKey(report), report)
}

/**
 * @param {HoldingKey} holding
 * @returns {Report | undefined} the holding's report that has not been sent
 */
export function unsentReportOf({ cph }) {
  return [...reports.values()].find(
    (report) => report.cph === cph && report.status === DRAFT_STATUS
  )
}

/**
 * @param {ReportKey} key
 * @returns {Report}
 * @throws {Boom.Boom} not found, for a report the holding does not have
 */
export function reportAt(key) {
  const report = reports.get(storeKey(key))

  if (!report) {
    throw Boom.notFound()
  }

  return report
}
