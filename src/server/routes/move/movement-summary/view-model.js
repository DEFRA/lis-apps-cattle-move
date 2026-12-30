import { plainEarTag } from '@defra/lis-species-cattle'
import { messageCode } from '@defra/lis-infra-ui-services/copy'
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
    heading: copy('LRS-2546'), // LRS-2546 Off-movement summary
    caption: copy('LRS-2547') // LRS-2547 Animals moving off your holding
  },
  on: {
    heading: copy('LRS-2548'), // LRS-2548 On-movement summary
    caption: copy('LRS-2549') // LRS-2549 Animals moving onto your holding
  }
}

const NOT_SUPPLIED = copy('LRS-2550') // LRS-2550 Not supplied

const MESSAGE_CODES = {
  addAnother: {
    required: 'LRS-2551', // LRS-2551 Select yes to add more animals or no to continue
    noAnimals: 'LRS-2552' // LRS-2552 Add at least one animal before continuing
  },
  animals: {
    notOnHolding: 'LRS-2553', // LRS-2553 {earTag} is not registered on your holding
    notRegistered: 'LRS-2554', // LRS-2554 {earTag} is not registered
    alreadyOnHolding: 'LRS-2555' // LRS-2555 {earTag} is already registered on your holding
  }
}

/**
 * @param {SummaryError} error
 * @returns {string} its message, naming the animal an animals error is about
 */
function messageOf({ field, code, earTagNumber = '' }) {
  return copy(messageCode(MESSAGE_CODES, field, code), {
    earTag: formatEarTag(plainEarTag(earTagNumber))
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
    // LRS-2510 Error: {title}
    pageTitle: errors.length ? copy('LRS-2510', { title: heading }) : heading,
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
