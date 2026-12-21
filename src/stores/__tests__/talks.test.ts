import { beforeEach, describe, expect, test, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import axios from 'axios'
import { formatTalkTime } from '@/util/datetime'
import { useTalksStore } from '../talks'

vi.mock('axios', () => ({
  default: {
    get: vi.fn()
  }
}))

const scheduleData = {
  data: [
    { Day: '1', Entry: 'Talk One', Type: 'talk', Start: '', End: '', Duration: '30', FAQ: '', Speakers: '' },
    { Day: '1', Entry: 'Coffee Break', Type: 'break', Start: '', End: '', Duration: '15', FAQ: '', Speakers: '' },
    { Day: '1', Entry: 'Registration', Type: 'other', Start: '', End: '', Duration: '60', FAQ: '', Speakers: '' },
    { Day: '1', Entry: 'Lunch Break', Type: 'break', Start: '', End: '', Duration: '60', FAQ: '', Speakers: '' },
    { Day: '2', Entry: 'Morning Break', Type: 'break', Start: '', End: '', Duration: '15', FAQ: '', Speakers: '' }
  ]
}

const queryIndexData = {
  data: [
    { path: '/2023/schedule/Talk One', title: 'Talk One - adaptTo() 2023', speakers: 'Speaker A' }
  ]
}

describe('talks store break/other handling', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.stubEnv('VITE_SCHEDULE_DATA_URL', 'https://adapt.to/2023/schedule-data.json')
    vi.stubEnv('VITE_QUERY_INDEX_URL', 'https://adapt.to/2023/query-index.json')
    vi.mocked(axios.get).mockImplementation((url: string) => {
      if (url.includes('schedule-data')) {
        return Promise.resolve({ data: scheduleData })
      }
      return Promise.resolve({ data: queryIndexData })
    })
  })

  test('generates stable break/other ids with shared per-day ordinals', async () => {
    const store = useTalksStore()
    await store.fill()

    const breaks = store.talks.filter(talk => talk.isBreakOther)
    expect(breaks.map(b => b.id)).to.deep.eq([
      '2023-break-other-day-1-1',
      '2023-break-other-day-1-2',
      '2023-break-other-day-1-3',
      '2023-break-other-day-2-1'
    ])
  })

  test('break and other entries use the entry text as title and carry no url', async () => {
    const store = useTalksStore()
    await store.fill()

    const coffeeBreak = store.talks.find(talk => talk.id === '2023-break-other-day-1-1')
    expect(coffeeBreak?.title).to.eq('Coffee Break')
    expect(coffeeBreak?.duration).to.eq(15)
    expect(coffeeBreak?.url).to.undefined
    expect(coffeeBreak?.isBreakOther).to.true

    const registration = store.talks.find(talk => talk.id === '2023-break-other-day-1-2')
    expect(registration?.title).to.eq('Registration')
    expect(registration?.duration).to.eq(60)
    expect(registration?.url).to.undefined
    expect(registration?.isBreakOther).to.true
  })

  test('breaks and others are kept in schedule order alongside talks', async () => {
    const store = useTalksStore()
    await store.fill()

    const nonLobbyIds = store.talks.filter(talk => !talk.lobby).map(talk => talk.id)
    expect(nonLobbyIds).to.deep.eq([
      '2023-talk-one',
      '2023-break-other-day-1-1',
      '2023-break-other-day-1-2',
      '2023-break-other-day-1-3',
      '2023-break-other-day-2-1'
    ])
  })
})

describe('talks store same-name speakers', () => {
  const sameNameScheduleData = {
    data: [
      { Day: '1', Entry: 'talk-one', Type: 'talk', Start: '', End: '', Duration: '30', FAQ: '', Speakers: '' },
      { Day: '1', Entry: 'talk-two', Type: 'talk', Start: '', End: '', Duration: '30', FAQ: '', Speakers: '' },
      { Day: '1', Entry: 'talk-three', Type: 'talk', Start: '', End: '', Duration: '30', FAQ: '', Speakers: '' },
      { Day: '1', Entry: 'Panel', Type: 'other_rating', Start: '', End: '', Duration: '30', FAQ: '', Speakers: 'nitin-gupta-nitigupt, Jane Doe' }
    ]
  }

  const sameNameQueryIndexData = {
    data: [
      { path: '/2023/' },
      { path: '/speakers/nitin-gupta', title: 'Nitin Gupta' },
      { path: '/speakers/nitin-gupta-nitigupt', title: 'Nitin Gupta' },
      { path: '/speakers/konrad-windszus', title: 'Konrad Windszus' },
      { path: '/2023/schedule/talk-one', title: 'Talk One - adaptTo() 2023', speakers: 'nitin-gupta' },
      { path: '/2023/schedule/talk-two', title: 'Talk Two - adaptTo() 2023', speakers: 'nitin-gupta-nitigupt, Konrad Windszus' },
      { path: '/2023/schedule/talk-three', title: 'Talk Three - adaptTo() 2023', speakers: 'Konrad Windszus,Unknown Speaker' }
    ]
  }

  beforeEach(() => {
    setActivePinia(createPinia())
    vi.stubEnv('VITE_SCHEDULE_DATA_URL', 'https://adapt.to/2023/schedule-data.json')
    vi.stubEnv('VITE_QUERY_INDEX_URL', 'https://adapt.to/query-index.json')
    vi.mocked(axios.get).mockImplementation((url: string) => {
      if (url.includes('schedule-data')) {
        return Promise.resolve({ data: sameNameScheduleData })
      }
      return Promise.resolve({ data: sameNameQueryIndexData })
    })
  })

  test('resolves speaker document names to display names', async () => {
    const store = useTalksStore()
    await store.fill()

    const speakersById = (id: string) => store.talks.find(talk => talk.id === id)?.speakers
    expect(speakersById('2023-talk-one')).to.eq('Nitin Gupta')
    expect(speakersById('2023-talk-two')).to.eq('Nitin Gupta, Konrad Windszus')
    expect(speakersById('2023-talk-three')).to.eq('Konrad Windszus, Unknown Speaker')
    expect(speakersById('2023-panel')).to.eq('Nitin Gupta, Jane Doe')
  })
})

describe('talks store query index paging', () => {
  const queryIndexUrl = 'https://adapt.to/query-index.json'
  const maxRows = 1000

  // simulates delivery of a query index with a maximum number of rows per response, talk and speaker are the last rows
  function mockQueryIndex(total: number, failingOffset?: number) {
    const rows = Array.from({ length: total - 2 }, (_, i) => ({ path: `/2020/page-${i}`, title: `Page ${i}` } as object))
    rows.push(
      { path: '/speakers/jane-doe', title: 'Jane Doe' },
      { path: '/2023/schedule/talk-one', title: 'Talk One - adaptTo() 2023', speakers: 'jane-doe' }
    )
    vi.mocked(axios.get).mockImplementation((url: string) => {
      if (url.includes('schedule-data')) {
        return Promise.resolve({ data: { data: [
          { Day: '1', Entry: 'talk-one', Type: 'talk', Start: '', End: '', Duration: '30', FAQ: '', Speakers: '' }
        ] } })
      }
      const params = new URL(url).searchParams
      const offset = Number(params.get('offset') ?? 0)
      const limit = Math.min(Number(params.get('limit') ?? maxRows), maxRows)
      if (offset === failingOffset) {
        return Promise.reject(new Error('Request failed'))
      }
      const data = rows.slice(offset, offset + limit)
      return Promise.resolve({ data: { total, offset, limit: data.length, data } })
    })
  }

  function getQueryIndexRequests() {
    return vi.mocked(axios.get).mock.calls.map(([url]) => url).filter(url => url.startsWith(queryIndexUrl))
  }

  beforeEach(() => {
    setActivePinia(createPinia())
    vi.mocked(axios.get).mockReset()
    vi.stubEnv('VITE_SCHEDULE_DATA_URL', 'https://adapt.to/2023/schedule-data.json')
    vi.stubEnv('VITE_QUERY_INDEX_URL', queryIndexUrl)
  })

  test.each([
    { total: 962, requests: [queryIndexUrl] },
    { total: 1000, requests: [queryIndexUrl] },
    { total: 1001, requests: [queryIndexUrl, `${queryIndexUrl}?offset=1000&limit=1000`] },
    { total: 2500, requests: [
      queryIndexUrl,
      `${queryIndexUrl}?offset=1000&limit=1000`,
      `${queryIndexUrl}?offset=2000&limit=1000`
    ] }
  ])('finds talk and speaker at the end of an index with $total rows', async ({ total, requests }) => {
    mockQueryIndex(total)
    const store = useTalksStore()
    await store.fill()

    expect(store.loadingError).to.undefined
    const talk = store.talks.find(talk => talk.id === '2023-talk-one')
    expect(talk?.title).to.eq('Talk One')
    expect(talk?.speakers).to.eq('Jane Doe')
    expect(getQueryIndexRequests()).to.deep.eq(requests)
  })

  test('reports an error if a later page cannot be loaded', async () => {
    vi.spyOn(console, 'error').mockImplementationOnce(() => {})
    mockQueryIndex(1001, 1000)
    const store = useTalksStore()
    await store.fill()

    expect(String(store.loadingError)).to.contain('offset=1000')
    expect(store.talks).to.deep.eq([])
  })
})

describe('talks store schedule times', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.stubEnv('VITE_SCHEDULE_DATA_URL', 'https://adapt.to/2027/schedule-data.json')
    vi.stubEnv('VITE_QUERY_INDEX_URL', 'https://adapt.to/query-index.json')
  })

  test('calculates missing times, also from rows that are not part of the talks', async () => {
    vi.mocked(axios.get).mockImplementation((url: string) => {
      if (url.includes('schedule-data')) {
        return Promise.resolve({ data: { data: [
          { Day: '1', Entry: '--- Day 1 ---', Type: 'day', Start: '2027-09-27 09:00', End: '', Duration: '', FAQ: '', Speakers: '' },
          { Day: '1', Entry: 'talk-one', Type: 'talk', Start: '', End: '', Duration: '30', FAQ: '5', Speakers: '' },
          { Day: '1', Entry: 'talk-not-published-yet', Type: 'talk', Start: '', End: '', Duration: '20', FAQ: '5', Speakers: '' },
          { Day: '1', Entry: 'Break', Type: 'break', Start: '', End: '', Duration: '15', FAQ: '', Speakers: '' },
          { Day: '1', Entry: 'Panel', Type: 'other_rating', Start: '2027-09-27 13:00', End: '', Duration: '45', FAQ: '', Speakers: '' }
        ] } })
      }
      return Promise.resolve({ data: { data: [
        { path: '/2027/schedule/talk-one', title: 'Talk One - adaptTo() 2027', speakers: 'Jane Doe' }
      ] } })
    })
    const store = useTalksStore()
    await store.fill()

    expect(store.loadingError).to.undefined
    expect(store.talks.filter(talk => !talk.lobby).map(talk => [talk.title, formatTalkTime(talk)])).to.deep.eq([
      ['Talk One', '09:00 - 09:35'],
      ['Break', '10:00 - 10:15'],
      ['Panel', '13:00 - 13:45']
    ])
  })
})
