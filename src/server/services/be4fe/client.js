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
import {
  OFF_MOVEMENT,
  ON_MOVEMENT
} from '#server/journeys/movement/direction.js'

/** @import { Direction } from '#server/journeys/movement/direction.js' */

// The compose stack publishes the BE4FE on this port (lis-dev
// .tools/compose/cattle-move.yml), so a sideloaded app reaches it there.
const localPort = 8088

const NOT_FOUND = 404

/**
 * @typedef {object} HoldingKey - a holding
 * @property {string} cph - the holding, as 12/345/6789
 */

/**
 * @typedef {object} MovementKey - a holding's movements in one direction
 * @property {string} cph - the holding, as 12/345/6789
 * @property {Direction} direction
 */

/**
 * @typedef {object} ReportKey - one of a holding's movement reports
 * @property {string} cph - the holding, as 12/345/6789
 * @property {Direction} direction
 * @property {string} submissionId
 */

/**
 * @typedef {object} AnimalKey - an animal of a movement report
 * @property {string} cph - the holding, as 12/345/6789
 * @property {Direction} direction
 * @property {string} submissionId
 * @property {string} animalId
 */

// The BE4FE's endpoints, through the service client: name resolution,
// API key, timeout and circuit breaker
const options = {
  environment: config.get('environment'),
  serviceName: 'lis-be4fe-cattle-move',
  port: localPort,
  apiKey: config.get('cattleMoveApi.apiKey'),
  timeout: config.get('cattleMoveApi.timeout'),
  circuitBreaker: config.get('cattleMoveApi.circuitBreaker')
}

// The BE4FE serves each direction's submissions under its own path prefix
const clients = {
  [OFF_MOVEMENT]: createSubmissionClient({
    ...options,
    pathPrefix: OFF_MOVEMENT
  }),
  [ON_MOVEMENT]: createSubmissionClient({ ...options, pathPrefix: ON_MOVEMENT })
}

/**
 * @param {string} direction
 * @returns {ReturnType<typeof createSubmissionClient>} the client of the direction's submissions
 * @throws {Boom.Boom} not found, for a direction that is not off or on
 */
export function submissionsFor(direction) {
  if (!Object.hasOwn(clients, direction)) {
    throw Boom.notFound()
  }

  return clients[direction]
}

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
  // The data endpoints are not under a direction, and the plain verbs are
  // never prefixed, so either client reaches them
  get: (path) => notFoundAsBoom(clients[OFF_MOVEMENT].get(path)),
  /**
   * @param {string} path
   * @param {object} payload - sent as JSON
   * @returns {Promise<{ payload: any }>} the BE4FE's answer
   */
  post: (path, payload) =>
    notFoundAsBoom(clients[OFF_MOVEMENT].post(path, { payload }))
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
