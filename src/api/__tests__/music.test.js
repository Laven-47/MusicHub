import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import axios from 'axios'

vi.mock('axios', () => ({ default: { get: vi.fn() } }))

const song = { kind: 'song', trackId: 42, trackName: '试听', country: 'TWN' }
const success = (...results) => ({ data: { results } })
const networkError = { code: 'ERR_NETWORK' }
let api

beforeEach(async () => {
  vi.resetModules()
  axios.get.mockReset()
  api = await import('../music')
})

afterEach(() => vi.useRealTimers())

describe('音乐目录', () => {
  it('中国大陆曲库为空时才查台湾，去重并记录实际曲库', async () => {
    axios.get.mockResolvedValueOnce(success()).mockResolvedValueOnce(success(song, song))
    expect(await api.searchSongs('  周杰伦 ', 8)).toMatchObject([
      { trackId: 42, country: 'TWN', storefront: 'TW' },
    ])
    expect(axios.get.mock.calls.map(([, { params }]) => params.country)).toEqual(['CN', 'TW'])
    expect(axios.get).toHaveBeenCalledWith(
      '/search',
      expect.objectContaining({
        baseURL: 'https://itunes.apple.com',
        params: { term: '周杰伦', limit: 8, media: 'music', entity: 'song', country: 'CN' },
      }),
    )
  })

  it('专辑支持备用曲库，歌手只查一次', async () => {
    const album = { collectionId: 2, collectionName: '范特西' }
    axios.get
      .mockResolvedValueOnce(success())
      .mockResolvedValueOnce(success(album))
      .mockResolvedValueOnce(success())
    expect(await api.searchAlbums('范特西')).toMatchObject([album])
    expect(await api.searchArtists('歌手')).toEqual([])
    expect(axios.get.mock.calls.map(([, { params }]) => params.country)).toEqual(['CN', 'TW', 'CN'])
  })

  it('批量查询按原顺序返回已找到的歌曲，无需为个别缺失歌曲再次请求', async () => {
    axios.get.mockResolvedValueOnce(success(song, { ...song, trackId: 2 }, { ...song, trackId: 6 }))
    expect(await api.getSongsByIds([2, 17, 42])).toMatchObject([
      { trackId: 2, storefront: 'CN' },
      { trackId: 42, storefront: 'CN' },
    ])
    expect(axios.get).toHaveBeenCalledTimes(1)
    expect(axios.get).toHaveBeenCalledWith(
      '/lookup',
      expect.objectContaining({
        params: { id: '2,17,42', country: 'CN' },
      }),
    )
  })

  it('批量查询全空时再查台湾曲库，拒绝无效或超量的 ID', async () => {
    axios.get.mockResolvedValueOnce(success()).mockResolvedValueOnce(success(song))
    expect(await api.getSongsByIds([1, 42])).toMatchObject([{ trackId: 42, storefront: 'TW' }])
    expect(await api.getSongsByIds([])).toEqual([])
    expect(await api.getSongsByIds(new Array(21).fill(42))).toEqual([])
    expect(await api.getSongDetail('1,42')).toBeNull()
    expect(axios.get).toHaveBeenCalledTimes(2)
  })

  it('按歌曲曲库加载详情，缺失时再查另一地区，兼容旧收藏', async () => {
    axios.get.mockResolvedValueOnce(success()).mockResolvedValueOnce(success(song))
    expect(await api.getSongDetail('42', 'TW')).toMatchObject({ trackId: 42, storefront: 'CN' })
    expect(await api.getSongDetail(42)).toMatchObject({ trackId: 42, storefront: 'CN' })
    expect(axios.get.mock.calls.map(([path, { params }]) => [path, params])).toEqual([
      ['/lookup', { id: '42', country: 'TW' }],
      ['/lookup', { id: '42', country: 'CN' }],
    ])
    expect(await api.getSongDetail('not-an-id')).toBeNull()
    expect(axios.get).toHaveBeenCalledTimes(2)
  })

  it('合并重复请求，缓存按分类和条数区分并自动过期', async () => {
    vi.useFakeTimers()
    axios.get.mockResolvedValue(success(song))
    await Promise.all([api.searchSongs('test'), api.searchSongs(' test ')])
    await api.searchSongs('test')
    expect(axios.get).toHaveBeenCalledTimes(1)
    await api.searchSongs('test', 8)
    vi.advanceTimersByTime(301000)
    await api.searchSongs('test')
    expect(axios.get).toHaveBeenCalledTimes(3)
  })
})

describe('传输容错', () => {
  it('备用接口受限时明确提示切换音源，不误报为空或重复发起请求', async () => {
    const blocked = { response: { status: 403 } }
    axios.get.mockRejectedValueOnce(networkError).mockRejectedValueOnce(blocked)
    await expect(api.searchSongs('测试')).rejects.toBe(blocked)
    expect(api.errorMessage(blocked)).toContain('切换音源')
    expect(axios.get).toHaveBeenCalledTimes(2)
  })
  it.each([networkError, { code: 'ECONNABORTED' }, { response: { status: 503 } }])(
    '直连失败时只尝试一次同源备用地址 (%j)',
    async (error) => {
      axios.get.mockRejectedValueOnce(error).mockResolvedValueOnce(success(song))
      expect(await api.searchSongs('重试')).toMatchObject([{ trackId: 42, storefront: 'CN' }])
      expect(axios.get.mock.calls.map(([, { baseURL }]) => baseURL)).toEqual([
        'https://itunes.apple.com',
        '/api',
      ])
    },
  )

  it('429 不切换代理或曲库，按 Retry-After 暂停再恢复', async () => {
    vi.useFakeTimers()
    const throttled = { response: { status: 429, headers: { 'retry-after': '40' } } }
    axios.get.mockRejectedValueOnce(throttled).mockResolvedValueOnce(success(song))
    await expect(api.searchSongs('a')).rejects.toBe(throttled)
    vi.advanceTimersByTime(39000)
    await expect(api.searchSongs('b')).rejects.toThrow('RATE_LIMITED')
    expect(axios.get).toHaveBeenCalledTimes(1)
    expect(api.errorMessage(throttled)).toContain('频繁')
    vi.advanceTimersByTime(1000)
    expect(await api.searchSongs('a')).toHaveLength(1)
  })

  it.each(['<html>SPA</html>', { results: {} }, { results: [null, {}] }])(
    '非法响应不能当作空结果或被缓存 (%j)',
    async (data) => {
      axios.get
        .mockRejectedValueOnce(networkError)
        .mockResolvedValueOnce({ data })
        .mockResolvedValueOnce(success(song))
      await expect(api.getSongDetail(42)).rejects.toThrow('INVALID_RESPONSE')
      expect(axios.get.mock.calls[1][1].baseURL).toBe('/api')
      expect(await api.getSongDetail(42)).toMatchObject({ trackId: 42 })
    },
  )
})

it('直连返回 HTML 时只回退到同源接口，不切换地区', async () => {
  axios.get
    .mockResolvedValueOnce({ data: '<html>not JSON</html>' })
    .mockResolvedValueOnce(success(song))
  expect(await api.searchSongs('试听')).toMatchObject([{ trackId: 42 }])
  expect(axios.get.mock.calls.map(([, config]) => [config.baseURL, config.params.country])).toEqual(
    [
      ['https://itunes.apple.com', 'CN'],
      ['/api', 'CN'],
    ],
  )
})
