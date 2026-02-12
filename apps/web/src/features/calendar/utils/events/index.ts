export { groupByDay, groupAllDayVsTimed, type EventLike } from "./grouping";
export {
  detectOverlaps,
  detectOverlapsWithProtectedInterval,
  assignConflictColumns,
  getProtectedEndMs,
  PROTECT_DURATION_MS,
  MIN_DURATION_MS,
  type EventWithTimes,
  type ConflictGroup,
} from "./overlap";
export {
  computeColumnOverlapPlacement,
  UNDER_SPAN,
  type ColumnPlacement,
} from "./placement";
export {
  computeHourGridLayout,
  minutesToHeightRatio,
  MIN_EVENT_HEIGHT_RATIO,
  CASCADE_OFFSET_RATIO,
  GUTTER_WIDTH_PERCENT,
  COLUMN_PADDING_PERCENT,
  type HourGridSlot,
  type EventLayoutMode,
  type HourGridLayoutOptions,
} from "./layout";
