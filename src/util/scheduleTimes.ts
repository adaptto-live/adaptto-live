import { parseSheetDateValue } from './datetime'

const minutesPerDay = 24 * 60

/** Columns of the schedule sheet that are relevant for the times. */
export interface ScheduleTimeRow {
  Day: string
  Start?: string
  End?: string
  Duration?: string
  FAQ?: string
}

/** Start and end time of a row as float date values, undefined if not known. */
export interface ScheduleTime {
  startTime?: number
  endTime?: number
}

/**
 * Get start and end times for all rows of a schedule sheet. Missing times are calculated:
 * - Start = end of the previous row of the same day
 * - End = start + duration + FAQ
 * An invalid value is not replaced by a calculated one, to make sure the mistake gets noticed.
 * The website (adaptto-website) contains the same logic, keep both in sync.
 * @param rows Rows of the schedule sheet
 * @returns Times for each row, in same order
 */
export function calculateScheduleTimes(rows : ScheduleTimeRow[]) : ScheduleTime[] {
  const previousEndPerDay = new Map<number, number|undefined>()
  return rows.map(row => {
    const day = Number.parseInt(row.Day, 10)
    if (!day) {
      return { startTime: undefined, endTime: undefined }
    }
    const startTime = isEmpty(row.Start) ? previousEndPerDay.get(day) : parseSheetDateValue(row.Start)
    let endTime : number|undefined
    if (!isEmpty(row.End)) {
      endTime = parseSheetDateValue(row.End)
    }
    else if (startTime !== undefined) {
      endTime = startTime + (parseMinutes(row.Duration) + parseMinutes(row.FAQ)) / minutesPerDay
    }
    previousEndPerDay.set(day, endTime)
    return { startTime, endTime }
  })
}

function isEmpty(value : string|undefined) : boolean {
  return String(value ?? '').trim() === ''
}

function parseMinutes(value : string|undefined) : number {
  return Number.parseInt(value ?? '', 10) || 0
}
