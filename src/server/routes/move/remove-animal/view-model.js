import { plainEarTag } from '@defra/lis-species-cattle'
import { formatEarTag } from '@defra/lis-infra-ui-services/nunjucks/filters'

import { copy } from '#server/copy/index.js'
import {
  animalPagePath,
  REMOVE_PAGE,
  reportPagePath,
  SUMMARY_PAGE
} from '../paths.js'

/** @import { Request } from '@hapi/hapi' */

// The same for both directions; the ear tag goes in a paragraph under it
// and in the title (LREG-1117 DQ2)
const HEADING = copy('cattle.move.heading.removeAnimal')

/**
 * @param {object} options
 * @param {Request} options.request - the prompt of a queued animal
 * @returns {object} the removal prompt view model
 */
export function buildViewModel({ request }) {
  const { params } = request
  const earTagNumber = formatEarTag(plainEarTag(params.animalId))
  const summaryPath = reportPagePath(params, SUMMARY_PAGE)

  return {
    pageTitle: copy('cattle.move.title.removeAnimal', { earTag: earTagNumber }),
    heading: HEADING,
    earTagNumber,
    // Back and No are fixed links to that direction's summary (RQ17, DQ4)
    backLinkHref: summaryPath,
    noHref: summaryPath,
    formAction: animalPagePath(params, REMOVE_PAGE)
  }
}
