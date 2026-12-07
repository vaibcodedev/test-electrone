/**
 * The value axis of every chart with one (recharts `YAxis`): as wide as its longest tick (`width="auto"`
 * measures the labels), so «105» or «3,5 тис. $» is never cut on the left. A fixed width plus a negative
 * chart margin (`left: -20`) clipped the first digit of three-digit counts. The chart margin on the left stays 0.
 */
export const Y_AXIS = { width: 'auto', tickLine: false, axisLine: false } as const
