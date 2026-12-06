/**
 * For an item of `FitRow` whose text may be shortened (a truncating badge): it asks for 80px, grows up to its own
 * width and ends with «…» — with less room than that it moves out of the row whole, never down to a bare dot.
 */
export const FIT_SHRINK = 'min-w-0 max-w-max shrink grow basis-20'
