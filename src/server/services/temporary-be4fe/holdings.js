/*
 * TEMPORARY, until the cattle-move backend-for-frontend (BE4FE) exists:
 * the cattle alive on each holding, as fixtures. The ones written out match
 * the journeys in .journeys/front-office/cattle-move-*.feature; any other
 * holding has no cattle. A sent movement report does not change them.
 */

/**
 * @typedef {object} HoldingAnimal - one of a holding's cattle
 * @property {string} earTagNumber
 * @property {string} dateOfBirth - yyyy-MM-dd
 * @property {'Male' | 'Female'} sex
 * @property {string} breed - the breed's full name
 */

const HERD_SIZE = 20
const NUMBER_DIGITS = 2
const BREEDS = ['Aberdeen Angus', 'Hereford', 'Charolais']
const DAYS_IN_FEBRUARY = 28

/**
 * Makes a holding's cattle up to HERD_SIZE, so there are enough to try a
 * movement of many animals: ear tags counting up from the last one written
 * out, of the same sex.
 * @param {HoldingAnimal[]} writtenOut - the holding's cattle given in full
 *   below, numbered from 01
 * @returns {HoldingAnimal[]} those and the animals after them
 */
function withMoreCattle(writtenOut) {
  const [{ earTagNumber, sex }] = writtenOut
  const herdPrefix = earTagNumber.slice(0, -NUMBER_DIGITS)
  const twoDigits = (number) => String(number).padStart(NUMBER_DIGITS, '0')
  const more = Array.from(
    { length: HERD_SIZE - writtenOut.length },
    (_, index) => {
      const number = writtenOut.length + index + 1

      return {
        earTagNumber: `${herdPrefix}${twoDigits(number)}`,
        dateOfBirth: `2023-02-${twoDigits((number % DAYS_IN_FEBRUARY) + 1)}`,
        sex,
        breed: BREEDS[number % BREEDS.length]
      }
    }
  )

  return [...writtenOut, ...more]
}

/** @type {Map<string, HoldingAnimal[]>} */
const FIXTURE_CATTLE = new Map([
  [
    '22/001/0001',
    withMoreCattle([
      {
        earTagNumber: 'UK200000000001',
        dateOfBirth: '2023-02-01',
        sex: 'Male',
        breed: 'Aberdeen Angus'
      },
      {
        earTagNumber: 'UK200000000002',
        dateOfBirth: '2023-02-08',
        sex: 'Male',
        breed: 'Hereford'
      },
      {
        earTagNumber: 'UK200000000003',
        dateOfBirth: '2023-02-15',
        sex: 'Male',
        breed: 'Charolais'
      }
    ])
  ],
  [
    '02/202/0021',
    withMoreCattle([
      {
        earTagNumber: 'UK400000000001',
        dateOfBirth: '2023-07-03',
        sex: 'Female',
        breed: 'Charolais'
      }
    ])
  ]
])

/**
 * @param {string} cph
 * @returns {HoldingAnimal[]} a copy of the holding's cattle
 */
export function cattleOf(cph) {
  return (FIXTURE_CATTLE.get(cph) ?? []).map((animal) => ({ ...animal }))
}

/**
 * @returns {HoldingAnimal[]} a copy of every holding's cattle
 */
export function allCattle() {
  return [...FIXTURE_CATTLE.keys()].flatMap(cattleOf)
}
