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

const HEADING = copy('cattle.move.heading.checkMovementDetails')

// The browser title names the direction; the heading does not (LREG-1117 DQ2)
const WORDING = {
  off: {
    pageTitle: copy('cattle.move.title.checkMovementDetailsOff'),
    dateKey: 'Off-movement date'
  },
  on: {
    pageTitle: copy('cattle.move.title.checkMovementDetailsOn'),
    dateKey: 'On-movement date'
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
      actions: { items: [{ text: 'Change', ...change }] }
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
    row(
      'Date of birth',
      herdRecord.dateOfBirth
        ? format(parseISO(herdRecord.dateOfBirth), LONG_DATE)
        : ''
    ),
    row('Sex', herdRecord.sex ?? ''),
    row('Breed', herdRecord.breed ?? '')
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
  const { pageTitle, dateKey } = WORDING[direction]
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
        visuallyHiddenText: dateKey.toLowerCase()
      }),
      row('Ear tag number', formatEarTag(earTag), {
        href: changePath(request, EAR_TAG_NUMBER),
        visuallyHiddenText: 'ear tag number'
      }),
      ...herdRecordRows(herdRecord)
    ]
  }
}
