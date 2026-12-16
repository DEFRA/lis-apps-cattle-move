/*
 * The cattle-move backend-for-frontend (BE4FE) holds each holding's movement
 * report (its "submission") and the animals in it, sends a report to the
 * cattle API, and knows each holding's cattle and which ear tags are an
 * animal nationally. It stores whatever it is given: each page validates its
 * answers before asking for a save.
 */
import Boom from '@hapi/boom'
import { createSubmissionClient } from '@defra/lis-hubs-infra-core'

import { config } from '#config/config.js'

// The compose stack publishes the BE4FE on this port (lis-dev
// .tools/compose/cattle-move.yml), so a sideloaded app reaches it there.
const localPort = 8088

const NOT_FOUND = 404

/**
 * @typedef {object} HoldingKey - a holding
 * @property {string} cph - the holding, as 12/345/6789
 */

/**
 * @typedef {object} ReportKey - one of a holding's movement reports
 * @property {string} cph - the holding, as 12/345/6789
 * @property {string} submissionId
 */

// The BE4FE's endpoints, through the service client: name resolution,
// API key, timeout and circuit breaker
export const submissions = createSubmissionClient({
  environment: config.get('environment'),
  serviceName: 'lis-be4fe-cattle-move',
  port: localPort,
  apiKey: config.get('cattleMoveApi.apiKey'),
  timeout: config.get('cattleMoveApi.timeout'),
  circuitBreaker: config.get('cattleMoveApi.circuitBreaker')
})

/**
 * A page about something the BE4FE does not hold is a page that does not
 * exist.
 * @template T
 * @param {Promise<T>} call - a call to the BE4FE
 * @returns {Promise<T>} its answer
 * @throws {Boom.Boom} not found, for a call the BE4FE answers not found
 */
async function notFoundAsBoom(call) {
  try {
    return await call
  } catch (error) {
    if (error.statusCode === NOT_FOUND) {
      throw Boom.notFound()
    }

    throw error
  }
}

// Every data call to the BE4FE is made through here
export const be4fe = {
  /**
   * @param {string} path
   * @returns {Promise<{ payload: any }>} the BE4FE's answer
   */
  get: (path) => notFoundAsBoom(submissions.get(path)),
  /**
   * @param {string} path
   * @param {object} payload - sent as JSON
   * @returns {Promise<{ payload: any }>} the BE4FE's answer
   */
  post: (path, payload) => notFoundAsBoom(submissions.post(path, { payload }))
}

/**
 * @param {string} cph - as 12/345/6789
 * @returns {string} the holding's CPH, each part encoded for a path
 */
function encodeCph(cph) {
  return cph.split('/').map(encodeURIComponent).join('/')
}

/**
 * @param {string} cph - as 12/345/6789
 * @returns {string} the path of what the BE4FE knows of the holding
 */
export function holdingDataPath(cph) {
  return `data/${encodeCph(cph)}`
}

/**
 * @param {ReportKey} key
 * @returns {string} the path of the report, as the BE4FE's submission
 *   endpoints serve it
 * @throws {Boom.Boom} not found, for an id no report can have
 */
export function reportPath({ cph, submissionId }) {
  // An id a URL would resolve away would reach another path; start is the
  // segment that starts a report
  if (
    typeof submissionId !== 'string' ||
    ['', '.', '..', 'start'].includes(submissionId)
  ) {
    throw Boom.notFound()
  }

  return `submission/${encodeCph(cph)}/${encodeURIComponent(submissionId)}`
}

/**
 * @param {ReportKey} key
 * @returns {string} the path of the report's own properties, which the
 *   shared submission client does not reach
 * @throws {Boom.Boom} not found, for an id no report can have
 */
export function reportPropertiesPath(key) {
  return `${reportPath(key)}/properties`
}
