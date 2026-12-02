export interface ChipOption<T extends string> {
  value: T
  label: string
  count?: number
  /** Colour class of a dot before the label (`bg-chart-2`): the legend of the same dots in the rows. */
  dot?: string
}

/** Value of the «show all» chip: ToggleGroup needs a value for it, and no real option uses this one. */
export const ALL_CHIP = '__all__'

/**
 * Selected chip of a secondary filter group: a neutral tint, so the screen keeps one lime filter group. Exported
 * for chip groups that are not FilterChips (the type switch of quick add).
 */
export const NEUTRAL_CHIP =
  'on:bg-foreground/12 on:text-foreground on:font-medium on:focus-visible:ring-ring'
