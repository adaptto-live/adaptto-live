import type { Talk } from '@/stores/talks'

const locale = 'en-GB'
const timeOptions : Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }
const sheetNumberPattern = /^\d+(\.\d+)?$/
const sheetTextPattern = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})(:00)?$/

/**
 * Format time.
 * Example: 10:30.
 * @param {Date} date Date/time value
 * @returns {string} Formatted time
 */
export function formatTime(date : Date) : string {
  return date.toLocaleTimeString(locale, timeOptions)
}

/**
 * Converts a number counting days since 1/1/1900 as used in Excel/Google Sheets to a date value.
 * @param {float} value Float date value from Excel/Google Sheets
 * @returns {Date} Date value
 */
export function convertSheetDateValue(value : number) : Date {
  const date = new Date(0)
  date.setUTCMilliseconds(Math.round((value - 25569) * 86400 * 1000))
  return date
}

/**
 * Parses a date/time value from a sheet.
 * Supports numbers counting days since 1/1/1900 as used in Excel/Google Sheets, and text with format "YYYY-MM-DD HH:MM".
 * @param value Value from sheet
 * @returns Float date value as used in Excel/Google Sheets or undefined if not valid
 */
export function parseSheetDateValue(value : string|undefined) : number|undefined {
  const text = String(value ?? '').trim()
  if (sheetNumberPattern.test(text)) {
    return Number.parseFloat(text) || undefined
  }
  const match = sheetTextPattern.exec(text)
  if (match) {
    const isoDate = `${match[1]}T${match[2]}:00.000Z`
    const date = new Date(isoDate)
    // skip dates that do not exist, e.g. February 30
    if (!Number.isNaN(date.getTime()) && date.toISOString() === isoDate) {
      return date.getTime() / (86400 * 1000) + 25569
    }
  }
  return undefined
}

/**
 * Time info for talk e.g. "10:30 - 11:00".
 * @param talk Talk
 * @returns Formatted time
 */
export function formatTalkTime(talk : Talk) : string|undefined {
  if (!talk.startTime || !talk.endTime) {
    return undefined
  }
  const start = convertSheetDateValue(talk.startTime)
  const end = convertSheetDateValue(talk.endTime)
  return `${formatTime(start)} - ${formatTime(end)}`
}

/**
 * Duration info for talk e.g. "30 min + 5 min FAQ".
 * @param talk Talk
 * @returns Formatted duration
 */
export function formatTalkDuration(talk : Talk) : string|undefined {
  if (!talk.duration) {
    return undefined
  }
  if (talk.durationFAQ) {
    return `${talk.duration} min + ${talk.durationFAQ} min FAQ`
  }
  else {
    return `${talk.duration} min`
  }
}

/**
 * Time and duration info for talk e.g. "10:30 - 11:00 (30 min + 5 min FAQ)".
 * @param talk Talk
 * @returns Formatted time + duration
 */
export function formatTalkTimeDuration(talk : Talk) : string|undefined {
  const talkTime = formatTalkTime(talk)
  const talkDuration = formatTalkDuration(talk)
  if (!talkTime || !talkDuration) {
    return undefined
  }
  return `${talkTime} (${talkDuration})`
}
