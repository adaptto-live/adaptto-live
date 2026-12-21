import { describe, expect, test } from 'vitest'
import { convertSheetDateValue } from '../datetime'
import { calculateScheduleTimes, type ScheduleTimeRow } from '../scheduleTimes'
import scheduleData2026 from './schedule-data-2026.json'

function toText(value? : number) : string|undefined {
  return value ? convertSheetDateValue(value).toISOString().substring(0, 16).replace('T', ' ') : undefined
}

// get times as text, to be able to compare them
function getTimes(rows : ScheduleTimeRow[]) {
  return calculateScheduleTimes(rows).map(({ startTime, endTime }) => [toText(startTime), toText(endTime)])
}

describe('calculateScheduleTimes', () => {
  test('calculates the same times as the original sheet of 2026', () => {
    const rows = scheduleData2026.data
    const expected = rows.map(row => [toText(Number.parseFloat(row.Start)), toText(Number.parseFloat(row.End))])
    // keep start only if it is not the end of the previous row
    const plannedRows = rows.map((row, index) => {
      const isCalculated = rows[index - 1]?.Day === row.Day && expected[index - 1][1] === expected[index][0]
      return { ...row, Start: isCalculated ? '' : expected[index][0], End: '' }
    })

    expect(plannedRows.filter(row => row.Start).length).to.be.below(10)
    expect(getTimes(plannedRows)).to.deep.eq(expected)
  })

  test('uses given times unchanged', () => {
    expect(calculateScheduleTimes([
      { Day: '1', Start: '44102.5', End: '44102.75', Duration: '30' },
      { Day: '1', Start: '44102.25', End: '44102.5', Duration: '30' }
    ])).to.deep.eq([
      { startTime: 44102.5, endTime: 44102.75 },
      { startTime: 44102.25, endTime: 44102.5 }
    ])
  })

  test('calculates times from the start of the day row', () => {
    expect(getTimes([
      { Day: '1', Start: '2027-09-27 09:00', End: '', Duration: '', FAQ: '' },
      { Day: '1', Start: '', End: '', Duration: '20', FAQ: '5' },
      { Day: '1', Duration: '15' }
    ])).to.deep.eq([
      ['2027-09-27 09:00', '2027-09-27 09:00'],
      ['2027-09-27 09:00', '2027-09-27 09:25'],
      ['2027-09-27 09:25', '2027-09-27 09:40']
    ])
  })

  test('continues after a gap and with a given end', () => {
    expect(getTimes([
      { Day: '1', Start: '2027-09-27 09:00', Duration: '30' },
      { Day: '1', Start: '2027-09-27 13:30', Duration: '30' },
      { Day: '1', End: '2027-09-27 15:00', Duration: '30' },
      { Day: '1', Duration: '30' }
    ])).to.deep.eq([
      ['2027-09-27 09:00', '2027-09-27 09:30'],
      ['2027-09-27 13:30', '2027-09-27 14:00'],
      ['2027-09-27 14:00', '2027-09-27 15:00'],
      ['2027-09-27 15:00', '2027-09-27 15:30']
    ])
  })

  test('does not continue on the next day', () => {
    expect(getTimes([
      { Day: '1', Start: '2027-09-27 09:00', Duration: '30' },
      { Day: '2', Duration: '30' }
    ])).to.deep.eq([
      ['2027-09-27 09:00', '2027-09-27 09:30'],
      [undefined, undefined]
    ])
  })

  test('ignores rows without day', () => {
    expect(getTimes([
      { Day: '1', Start: '2027-09-27 09:00', Duration: '30' },
      { Day: '', Start: '', End: '', Duration: '' },
      { Day: '1', Duration: '30' }
    ])).to.deep.eq([
      ['2027-09-27 09:00', '2027-09-27 09:30'],
      [undefined, undefined],
      ['2027-09-27 09:30', '2027-09-27 10:00']
    ])
  })

  test('does not hide an invalid start', () => {
    expect(getTimes([
      { Day: '1', Start: '2027-09-27 09:00', Duration: '30' },
      { Day: '1', Start: '27.09.2027 13:30', Duration: '30' },
      { Day: '1', Duration: '30' },
      { Day: '1', Start: '2027-09-27 15:00', Duration: '30' }
    ])).to.deep.eq([
      ['2027-09-27 09:00', '2027-09-27 09:30'],
      [undefined, undefined],
      [undefined, undefined],
      ['2027-09-27 15:00', '2027-09-27 15:30']
    ])
  })
})
