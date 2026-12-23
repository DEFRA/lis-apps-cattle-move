import { format } from 'date-fns'
import { plainEarTag } from '@defra/lis-species-cattle'

import { DATE_FORMAT, toUkDate } from '#server/common/helpers/calendar-date.js'
import {
  EAR_TAG_NUMBER,
  MOVEMENT_DATE
} from '#server/journeys/movement/movement-details.js'
import { OFF_MOVEMENT } from '#server/journeys/movement/direction.js'
import { queuedEarTagsOf } from '../animal-rules.js'
import {
  checkPagePath,
  isReturningToCheck,
  keepReturn
} from '../check-return.js'
import { echoed } from '../form-limits.js'
import {
  animalPagePath,
  holdingOverviewPath,
  MOVEMENT_DETAILS_PAGE,
  reportPagePath,
  SUMMARY_PAGE
} from '../paths.js'
import { getMessage } from './messages.js'

/** @import { Request } from '@hapi/hapi' */
/** @import { HoldingAnimal } from '#server/services/be4fe/data.js' */
/** @import { FieldError, MovementDetails } from '#server/journeys/movement/movement-details.js' */

const HEADING = 'Movement details'

// The browser title names the direction; the heading does not (LREG-1117 DQ2)
const WORDING = {
  off: { pageTitle: 'Off-movement details', dateLabel: 'Off-movement date' },
  on: { pageTitle: 'On-movement details', dateLabel: 'On-movement date' }
}

/**
 * @param {Request} request
 * @returns {string} the page's own address, for a new animal or a saved one
 */
function ownPath(request) {
  const { params } = request

  return params.animalId
    ? animalPagePath(params, MOVEMENT_DETAILS_PAGE)
    : reportPagePath(params, MOVEMENT_DETAILS_PAGE)
}

/**
 * Back from a Change link is the check page it came from; otherwise the
 * summary once the movement holds another animal, and the holding overview
 * for its first (RQ17).
 * @param {Request} request
 * @param {string[]} queued - the movement's other animals
 * @returns {string}
 */
function backLinkPath(request, queued) {
  if (request.params.animalId && isReturningToCheck(request)) {
    return checkPagePath(request)
  }

  return queued.length
    ? reportPagePath(request.params, SUMMARY_PAGE)
    : holdingOverviewPath(request.params.cph)
}

/**
 * @param {object} options
 * @param {Request} options.request - after demandUnsentReport
 * @param {MovementDetails} options.values - to show in the fields
 * @param {HoldingAnimal[]} options.holdingCattle - read for an off movement
 * @param {FieldError[]} [options.errors]
 * @returns {object} the movement details view model
 */
export function buildViewModel({
  request,
  values,
  holdingCattle,
  errors = []
}) {
  const { direction } = request.params
  const isOffMovement = direction === OFF_MOVEMENT
  const { pageTitle, dateLabel } = WORDING[direction]
  const queued = queuedEarTagsOf(request)
  const queuedSet = new Set(queued.map((earTag) => plainEarTag(earTag)))
  const messageFor = (field) => {
    const error = errors.find((each) => each.field === field)

    return error && { text: getMessage(error.field, error.code) }
  }
  const field = (name) => ({
    value: echoed(values[name]),
    errorMessage: messageFor(name)
  })

  return {
    pageTitle: errors.length ? `Error: ${pageTitle}` : pageTitle,
    heading: HEADING,
    dateLabel,
    backLinkHref: backLinkPath(request, queued),
    formAction: keepReturn(request, ownPath(request)),
    isOnMovement: !isOffMovement,
    showNoCattle: isOffMovement && holdingCattle.length === 0,
    maxDate: format(toUkDate(new Date()), DATE_FORMAT),
    errorList: errors.map((error) => ({
      text: getMessage(error.field, error.code),
      href: `#${error.field}`
    })),
    fields: {
      [MOVEMENT_DATE]: field(MOVEMENT_DATE),
      [EAR_TAG_NUMBER]: field(EAR_TAG_NUMBER)
    },
    // The holding's cattle less those already in this movement (Q24)
    earTagItems: isOffMovement
      ? holdingCattle
          .map(({ earTagNumber }) => earTagNumber)
          .filter((earTagNumber) => !queuedSet.has(plainEarTag(earTagNumber)))
      : []
  }
}
