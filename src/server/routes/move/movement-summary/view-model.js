import { plainEarTag } from '@defra/lis-species-cattle'
import { errorText } from '@defra/lis-infra-ui-services/copy'
import { formatEarTag } from '@defra/lis-infra-ui-services/nunjucks/filters'

import { copy } from '#server/copy/index.js'
import { OFF_MOVEMENT } from '#server/journeys/movement/direction.js'
import { longMovementDate } from '../long-date.js'
import {
  animalPagePath,
  CHECK_PAGE,
  holdingOverviewPath,
  REMOVE_PAGE,
  reportPagePath,
  SUMMARY_PAGE
} from '../paths.js'

/** @import { Request } from '@hapi/hapi' */
/** @import { HeldAnimal } from '#server/services/be4fe/animal.js' */
/** @import { HoldingAnimal } from '#server/services/be4fe/data.js' */

/**
 * @typedef {object} SummaryError
 * @property {'addAnother' | 'animals'} field
 * @property {string} code
 * @property {string} [animalId] - the animal an animals error is about
 * @property {string} [earTagNumber]
 */

// The title equals the heading (LREG-1117 DQ2)
const WORDING = {
  off: {
    heading: copy('cattle.move.title.movementSummaryOff'),
    caption: 'Animals moving off your holding'
  },
  on: {
    heading: copy('cattle.move.title.movementSummaryOn'),
    caption: 'Animals moving onto your holding'
  }
}

const NOT_SUPPLIED = 'Not supplied'

/**
 * @param {SummaryError} error
 * @returns {string} its message, naming the animal an animals error is about
 */
function messageOf(error) {
  return errorText(copy, 'cattle.move.error', error, {
    values: { earTag: formatEarTag(plainEarTag(error.earTagNumber ?? '')) }
  })
}

/**
 * @param {SummaryError} error
 * @returns {string} where the error summary links to
 */
function hrefOf(error) {
  return error.field === 'animals' ? `#animal-${error.animalId}` : '#addAnother'
}

/**
 * @param {object} options
 * @param {Request} options.request - after demandUnsentReport
 * @param {HeldAnimal[]} options.animals - the report's animals
 * @param {HoldingAnimal[]} options.holdingCattle - the holding's cattle, read
 *   now and not stored
 * @param {string} [options.addAnother] - the answer as posted
 * @param {SummaryError[]} [options.errors]
 * @returns {object} the movement summary view model
 */
export function buildViewModel({
  request,
  animals,
  holdingCattle,
  addAnother = '',
  errors = []
}) {
  const { params } = request
  const { heading, caption } = WORDING[params.direction]
  const herdRecords = new Map(
    holdingCattle.map((each) => [plainEarTag(each.earTagNumber), each])
  )
  const radioErrors = errors.filter(({ field }) => field === 'addAnother')

  return {
    pageTitle: errors.length
      ? copy('cattle.move.title.errorPrefix', { title: heading })
      : heading,
    heading,
    caption,
    // An on movement shows no herd record (LREG-1117 RQ8)
    showHerdColumns: params.direction === OFF_MOVEMENT,
    backLinkHref: holdingOverviewPath(params.cph),
    formAction: reportPagePath(params, SUMMARY_PAGE),
    animals: animals.map(({ animalId, earTagNumber, movementDate }) => {
      const herdRecord = herdRecords.get(plainEarTag(earTagNumber))

      return {
        id: `animal-${animalId}`,
        earTagNumber: formatEarTag(plainEarTag(earTagNumber)),
        href: `${animalPagePath(params, CHECK_PAGE, animalId)}?return=summary`,
        sex: herdRecord?.sex || NOT_SUPPLIED,
        breed: herdRecord?.breed || NOT_SUPPLIED,
        movementDate: longMovementDate(movementDate),
        removeHref: animalPagePath(params, REMOVE_PAGE, animalId)
      }
    }),
    values: { addAnother },
    errorList: errors.map((error) => ({
      text: messageOf(error),
      href: hrefOf(error)
    })),
    fieldErrors: radioErrors.length
      ? { addAnother: { text: messageOf(radioErrors[0]) } }
      : {}
  }
}
