/*
 * What the pages need to know of a holding's cattle and of ear tags
 * nationally.
 */
import { be4fe, holdingDataPath } from '#server/services/be4fe/client.js'

/** @import Boom from '@hapi/boom' */

/**
 * @typedef {object} HoldingAnimal - one of a holding's cattle
 * @property {string} earTagNumber
 * @property {string} [dateOfBirth] - yyyy-MM-dd; absent when the cattle API
 *   does not know it
 * @property {string} [sex] - as the cattle API reports it
 * @property {string} [breed] - the breed's full name
 */

/**
 * The holding's cattle that are alive.
 * @param {{ cph: string }} holding
 * @returns {Promise<HoldingAnimal[]>}
 * @throws {Boom.Boom} not found, for a holding the BE4FE does not know
 */
export async function getHoldingCattle({ cph }) {
  const { payload } = await be4fe.get(`${holdingDataPath(cph)}/animals`)

  return (payload.animals ?? []).map((animal) => ({
    earTagNumber: animal.eartag,
    dateOfBirth: animal['date-of-birth'] ?? undefined,
    sex: animal.sex ?? undefined,
    breed: animal.breed ?? undefined
  }))
}

/**
 * The national existence check: which of the ear tags are a live animal on
 * any holding, in one call for the whole list.
 * @param {{ earTagNumbers: string[] }} lookup
 * @returns {Promise<string[]>} those that are, in capitals with no spaces,
 *   each once, in the order given
 */
export async function findRegisteredEarTags({ earTagNumbers }) {
  const { payload } = await be4fe.post('data/animals/registered', {
    eartags: earTagNumbers
  })

  return payload.eartags ?? []
}
