/*
 * TEMPORARY, until the cattle-move backend-for-frontend (BE4FE) exists:
 * what the pages need to know of a holding's cattle and of ear tags
 * nationally, answered from fixtures and shaped as the BE4FE's data client.
 * Keep these functions' shape when they become calls to the BE4FE.
 */
import { plainEarTag } from '@defra/lis-species-cattle'

import { allCattle, cattleOf } from './holdings.js'

/** @import { HoldingAnimal } from './holdings.js' */
/** @import { HoldingKey } from './store.js' */

/**
 * The holding's cattle that are alive.
 * @param {HoldingKey} holding
 * @returns {Promise<HoldingAnimal[]>}
 */
export async function getHoldingCattle({ cph }) {
  return cattleOf(cph)
}

/**
 * The national existence check: which of the ear tags are an animal on any
 * holding, in one call for the whole list.
 * @param {{ earTagNumbers: string[] }} lookup
 * @returns {Promise<string[]>} those that are, in capitals with no spaces,
 *   in the order given
 */
export async function findRegisteredEarTags({ earTagNumbers }) {
  const registered = new Set(
    allCattle().map(({ earTagNumber }) => plainEarTag(earTagNumber))
  )

  return [
    ...new Set(earTagNumbers.map((earTag) => plainEarTag(earTag)))
  ].filter((earTag) => registered.has(earTag))
}
