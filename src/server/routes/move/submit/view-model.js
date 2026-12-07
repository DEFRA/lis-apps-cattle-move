import { CHECK_PAGE } from '../check-return.js'
import { SUBMIT_PAGE, reportPagePath } from '../paths.js'

const PAGE_TITLE = 'Now submit your movement report'

/**
 * @param {object} options
 * @param {object} options.request
 * @returns {object} the submit page view model
 */
export function buildViewModel({ request }) {
  const { cph, submissionId } = request.params

  return {
    pageTitle: PAGE_TITLE,
    heading: PAGE_TITLE,
    backLinkHref: reportPagePath(cph, submissionId, CHECK_PAGE),
    formAction: reportPagePath(cph, submissionId, SUBMIT_PAGE)
  }
}
