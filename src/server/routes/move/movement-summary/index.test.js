import { readFileSync } from 'node:fs'
import { createNunjucksConfig } from '@defra/lis-infra-ui-services/nunjucks/plugin'
import { config } from '#config/config.js'
import { copy } from '#server/copy/index.js'

const { environment } = createNunjucksConfig({
  config,
  logger: {},
  moduleId: 'cattle-move',
  copy
}).options.compileOptions
const source = readFileSync(new URL('./index.njk', import.meta.url), 'utf8')

/**
 * @param {string} earTagNumber
 * @returns {string} the page, rendered with one animal
 */
function renderAnimal(earTagNumber) {
  return environment.renderString(source, {
    getAssetPath: (asset) => asset,
    errorList: [],
    fieldErrors: {},
    values: {},
    animals: [
      {
        id: 'animal-1',
        href: '/check',
        removeHref: '/remove',
        earTagNumber
      }
    ]
  })
}

describe('movement summary page', () => {
  test('the Remove link names the animal to a screen reader', () => {
    // Act
    const html = renderAnimal('UK 200000 000003')

    // Assert
    expect(html).toContain(
      'href="/remove">Remove<span class="govuk-visually-hidden"> UK 200000 000003</span></a>'
    )
  })

  test('an ear tag with markup in it is escaped in the Remove link', () => {
    // Act
    const html = renderAnimal('<b>UK</b>')

    // Assert
    expect(html).toContain(
      'href="/remove">Remove<span class="govuk-visually-hidden"> &lt;b&gt;UK&lt;/b&gt;</span></a>'
    )
    expect(html).not.toContain('<b>UK')
  })
})
