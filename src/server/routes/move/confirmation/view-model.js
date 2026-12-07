import { holdingOverviewPath } from '../paths.js'

/**
 * @param {number} animalCount
 * @returns {string} what was reported, a single movement worded as one
 */
function reported(animalCount) {
  return animalCount === 1
    ? '1 movement reported'
    : `${animalCount} movements reported`
}

/**
 * @param {object} options
 * @param {object} options.request
 * @param {number} options.animalCount - how many animals the report sent
 * @returns {object} the confirmation view model
 */
export function buildViewModel({ request, animalCount }) {
  const title = reported(animalCount)

  return {
    pageTitle: title,
    heading: title,
    // "The LRS homepage" is the overview of the holding reported on (Q32)
    homeHref: holdingOverviewPath(request.params.cph)
  }
}
