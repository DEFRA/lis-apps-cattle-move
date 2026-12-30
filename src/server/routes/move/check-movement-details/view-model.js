import { format, parseISO } from 'date-fns'
import { plainEarTag } from '@defra/lis-species-cattle'
import { formatEarTag } from '@defra/lis-infra-ui-services/nunjucks/filters'

import { copy } from '#server/copy/index.js'
import { OFF_MOVEMENT } from '#server/journeys/movement/direction.js'
import {
  EAR_TAG_NUMBER,
  MOVEMENT_DATE
} from '#server/journeys/movement/movement-details.js'
import { changePath, keepReturn, returnOf } from '../check-return.js'
import { LONG_DATE, longMovementDate } from '../long-date.js'
import {
  animalPagePath,
  CHECK_PAGE,
  MOVEMENT_DETAILS_PAGE,
  reportPagePath,
  SUMMARY_PAGE
} from '../paths.js'

/** @import { Request } from '@hapi/hapi' */
/** @import { HeldAnimal } from '#server/services/be4fe/animal.js' */
/** @import { HoldingAnimal } from '#server/services/be4fe/data.js' */

const HEADING = copy('LRS-2536') // LRS-2536 Check details

// The browser title names the direction; the heading does not (LREG-1117 DQ2)
const WORDING = {
  off: {
    pageTitle: copy('LRS-2537'), // LRS-2537 Check off-movement details
    dateKey: copy('LRS-2518'), // LRS-2518 Off-movement date
    dateChange: copy('LRS-2539') // LRS-2539 off-movement date
  },
  on: {
    pageTitle: copy('LRS-2538'), // LRS-2538 Check on-movement details
    dateKey: copy('LRS-2520'), // LRS-2520 On-movement date
    dateChange: copy('LRS-2540') // LRS-2540 on-movement date
  }
}

/**
 * @param {string} key
 * @param {string} text
 * @param {object} [change] - the Change link, if the row has one
 * @param {string} change.href
 * @param {string} change.visuallyHiddenText
 * @returns {object} a summary list row
 */
function row(key, text, change) {
  return {
    key: { text: key },
    value: { text },
    ...(change && {
      // LRS-2541 Change
      actions: { items: [{ text: copy('LRS-2541'), ...change }] }
    })
  }
}

/**
 * @param {HoldingAnimal | undefined} herdRecord - the animal on the holding,
 *   for an off movement
 * @returns {object[]} its date of birth, sex and breed; none without one
 */
function herdRecordRows(herdRecord) {
  if (!herdRecord) {
    return []
  }

  return [
    // LRS-2543 Date of birth
    row(
      copy('LRS-2543'),
      herdRecord.dateOfBirth
        ? format(parseISO(herdRecord.dateOfBirth), LONG_DATE)
        : ''
    ),
    // LRS-2544 Sex
    row(copy('LRS-2544'), herdRecord.sex ?? ''),
    // LRS-2545 Breed
    row(copy('LRS-2545'), herdRecord.breed ?? '')
  ]
}

/**
 * Back is a fixed link (LREG-1117 RQ17): to the summary when opened from
 * it, otherwise to Movement details, which opens filled in from the saved
 * animal.
 * @param {Request} request
 * @returns {string}
 */
function backLinkPath(request) {
  return returnOf(request) === 'summary'
    ? reportPagePath(request.params, SUMMARY_PAGE)
    : animalPagePath(request.params, MOVEMENT_DETAILS_PAGE)
}

/**
 * @param {object} options
 * @param {Request} options.request
 * @param {HeldAnimal} options.animal - the animal of the page, as saved
 * @param {HoldingAnimal[]} options.holdingCattle - the holding's cattle, for
 *   an off movement; read at render and not stored
 * @returns {object} the check details view model
 */
export function buildViewModel({ request, animal, holdingCattle }) {
  const { direction } = request.params
  const { pageTitle, dateKey, dateChange } = WORDING[direction]
  const earTag = plainEarTag(animal.earTagNumber)
  // An on movement shows no herd record (LREG-1117 RQ8)
  const herdRecord =
    direction === OFF_MOVEMENT
      ? holdingCattle.find((each) => plainEarTag(each.earTagNumber) === earTag)
      : undefined

  return {
    pageTitle,
    heading: HEADING,
    backLinkHref: backLinkPath(request),
    formAction: keepReturn(request, animalPagePath(request.params, CHECK_PAGE)),
    rows: [
      row(dateKey, longMovementDate(animal.movementDate), {
        href: changePath(request, MOVEMENT_DATE),
        visuallyHiddenText: dateChange
      }),
      // LRS-2533 Ear tag number
      // LRS-2542 ear tag number
      row(copy('LRS-2533'), formatEarTag(earTag), {
        href: changePath(request, EAR_TAG_NUMBER),
        visuallyHiddenText: copy('LRS-2542')
      }),
      ...herdRecordRows(herdRecord)
    ]
  }
}
