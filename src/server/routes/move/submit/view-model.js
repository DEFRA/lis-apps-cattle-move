import { copy } from '#server/copy/index.js'
import { SUBMIT_PAGE, SUMMARY_PAGE, reportPagePath } from '../paths.js'

const PAGE_TITLE = copy('LRS-2568') // LRS-2568 Now submit your movement report

/**
 * @param {object} options
 * @param {object} options.request
 * @returns {object} the submit page view model
 */
export function buildViewModel({ request }) {
  return {
    pageTitle: PAGE_TITLE,
    heading: PAGE_TITLE,
    backLinkHref: reportPagePath(request.params, SUMMARY_PAGE),
    formAction: reportPagePath(request.params, SUBMIT_PAGE)
  }
}
