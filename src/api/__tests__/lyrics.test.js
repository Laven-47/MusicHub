import { beforeEach, expect, it, vi } from 'vitest'
import axios from 'axios'
import { getLyrics, parseLyrics } from '../lyrics'

vi.mock('axios', () => ({ default: { get: vi.fn() } }))
beforeEach(() => axios.get.mockReset())
const song = { trackId: 'netease:123' }
const signal = new window.AbortController().signal

it('parses repeated timestamps, offsets and different precisions in chronological order', () => {
  expect(parseLyrics('[ar:Test]\n[offset:100]\n[01:00.100][00:02.1]A\n[00:01.10]B')).toEqual([
    { time: 1, text: 'B' },
    { time: 2, text: 'A' },
    { time: 60, text: 'A' },
  ])
})
it('keeps plain lyrics and rejects markup', () => {
  expect(parseLyrics('A\n B ')).toEqual([
    { time: null, text: 'A' },
    { time: null, text: 'B' },
  ])
  expect(parseLyrics('<html>blocked</html>')).toEqual([])
})
it('loads the same track from the backup if the first response is empty', async () => {
  axios.get.mockResolvedValueOnce({ data: '' }).mockResolvedValueOnce({ data: '[00:03]A' })
  expect(await getLyrics(song, signal)).toEqual([{ time: 3, text: 'A' }])
  expect(axios.get.mock.calls.every(([url]) => url.endsWith('type=lrc&id=123'))).toBe(true)
})
it('does not retry cancelled lyrics', async () => {
  const ctrl = new window.AbortController()
  ctrl.abort()
  axios.get.mockRejectedValueOnce(new Error('abort'))
  await expect(getLyrics(song, ctrl.signal)).rejects.toThrow('abort')
  expect(axios.get).toHaveBeenCalledOnce()
})
it('checks artist and duration for previews', async () => {
  const track = { trackName: 'Demo', artistName: 'Test', trackTimeMillis: 120000 }
  axios.get.mockResolvedValue({
    data: [
      { ...track, duration: 160, plainLyrics: 'wrong' },
      { ...track, duration: 120, plainLyrics: 'right' },
    ],
  })
  expect(await getLyrics(track, signal)).toEqual([{ text: 'right', time: null }])
  expect(await getLyrics({ ...track, artistName: 'Other' }, signal)).toEqual([])
})
