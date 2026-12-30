import { copy } from '#server/copy/index.js'
import { holdingOverviewPath } from '../paths.js'

/**
 * @param {object} options
 * @param {object} options.request
 * @param {number} options.animalCount - how many animals the report sent
 * @returns {object} the confirmation view model
 */
export function buildViewModel({ request, animalCount }) {
  // LRS-2571 {count, plural, one {{count} movement reported} other {{count} movements reported}}
  const title = copy('LRS-2571', { count: animalCount })

  return {
    pageTitle: title,
    heading: title,
    // "The LRS homepage" is the overview of the holding reported on (Q32)
    homeHref: holdingOverviewPath(request.params.cph)
  }
}
