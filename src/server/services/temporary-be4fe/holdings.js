/*
 * TEMPORARY, until the cattle-move backend-for-frontend (BE4FE) exists:
 * the cattle alive on each holding, as fixtures. They match the journeys in
 * .journeys/front-office/cattle-move-*.feature; any other holding has no
 * cattle. A sent movement report does not change them.
 */

/**
 * @typedef {object} HoldingAnimal - one of a holding's cattle
 * @property {string} earTagNumber
 * @property {string} dateOfBirth - yyyy-MM-dd
 * @property {'Male' | 'Female'} sex
 * @property {string} breed - the breed's full name
 */

/** @type {Map<string, HoldingAnimal[]>} */
const FIXTURE_CATTLE = new Map([
  [
    '22/001/0001',
    [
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
    ]
  ],
  [
    '02/202/0021',
    [
      {
        earTagNumber: 'UK400000000001',
        dateOfBirth: '2023-07-03',
        sex: 'Female',
        breed: 'Charolais'
      }
    ]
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
