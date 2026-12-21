import { expect, test } from 'vitest'
import type { Talk } from '@/stores/talks'
import { convertSheetDateValue, formatTalkDuration, formatTalkTime, formatTalkTimeDuration, formatTime, parseSheetDateValue } from '../datetime'

test('formatTime', () => {
  expect(formatTime(new Date(Date.UTC(2021, 5, 15, 12, 10)))).to.eq('12:10')
})

test('convertSheetDateValue', () => {
  expect(convertSheetDateValue(44102.416666666664).toISOString()).to.eq('2020-09-28T10:00:00.000Z')
  expect(convertSheetDateValue(44466.46527777778).toISOString()).to.eq('2021-09-27T11:10:00.000Z')
})

test('parseSheetDateValue number', () => {
  expect(parseSheetDateValue('44102.416666666664')).to.eq(44102.416666666664)
  expect(parseSheetDateValue(' 44102 ')).to.eq(44102)
})

test.each([
  ['2027-09-27 09:05', '2027-09-27T09:05:00.000Z'],
  [' 2027-09-27 23:59 ', '2027-09-27T23:59:00.000Z'],
  ['2027-09-27T09:05:00', '2027-09-27T09:05:00.000Z']
])('parseSheetDateValue text %j', (value, expected) => {
  expect(convertSheetDateValue(parseSheetDateValue(value) as number).toISOString()).to.eq(expected)
})

test.each([undefined, '', ' ', '0', 'abc', '09:05', '2027-09-27', '27.09.2027 09:05', '27/09/27 09:05',
  '2027-02-30 09:05', '2027-13-01 09:05', '2027-09-27 25:00', '2027-09-27 9:05'
])('parseSheetDateValue invalid %j', value => {
  expect(parseSheetDateValue(value)).to.undefined
})

const talk : Talk = { id: 'talk-1', title: 'Talk 1', day: 1,
  startTime: 44102.416666666664, endTime: 44466.46527777778,
  duration: 30, durationFAQ: 10 }

const talkNoFaq : Talk = { id: 'talk-1', title: 'Talk 1', day: 1,
    startTime: 44102.416666666664, endTime: 44466.46527777778,
    duration: 30 }
  
const talkNoTimeDuration : Talk = { id: 'talk-1', title: 'Talk 1', day: 1 }
 
test('formatTalkTime', () => {
  expect(formatTalkTime(talk)).to.eq('10:00 - 11:10')
  expect(formatTalkTime(talkNoFaq)).to.eq('10:00 - 11:10')
  expect(formatTalkTime(talkNoTimeDuration)).to.undefined
})

test('formatTalkDuration', () => {
  expect(formatTalkDuration(talk)).to.eq('30 min + 10 min FAQ')
  expect(formatTalkDuration(talkNoFaq)).to.eq('30 min')
  expect(formatTalkDuration(talkNoTimeDuration)).to.undefined
})

test('formatTalkTimeDuration', () => {
  expect(formatTalkTimeDuration(talk)).to.eq('10:00 - 11:10 (30 min + 10 min FAQ)')
  expect(formatTalkTimeDuration(talkNoFaq)).to.eq('10:00 - 11:10 (30 min)')
  expect(formatTalkTimeDuration(talkNoTimeDuration)).to.undefined
})
