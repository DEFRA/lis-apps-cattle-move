/*
 * The two directions a holding's cattle move in: off the holding, and on to
 * it. Each direction has its own movement report and its own address.
 */

/** @typedef {'off' | 'on'} Direction */

export const OFF_MOVEMENT = 'off'
export const ON_MOVEMENT = 'on'
export const DIRECTIONS = [OFF_MOVEMENT, ON_MOVEMENT]
