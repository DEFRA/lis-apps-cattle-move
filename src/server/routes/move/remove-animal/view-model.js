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
// LRS-2565 Are you sure you want to remove this animal from the movement?
const HEADING = copy('LRS-2565')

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
    // LRS-2566 Remove {earTag} from the movement
    pageTitle: copy('LRS-2566', { earTag: earTagNumber }),
    heading: HEADING,
    earTagNumber,
    // Back and No are fixed links to that direction's summary (RQ17, DQ4)
    backLinkHref: summaryPath,
    noHref: summaryPath,
    formAction: animalPagePath(params, REMOVE_PAGE)
  }
}
