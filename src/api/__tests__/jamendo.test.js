// @vitest-environment node
import { describe, it, beforeEach, afterEach, vi, expect } from 'vitest'
import axios from 'axios'
import { onRequest } from '../../../functions/api/jamendo'
import { jamendoTrending, jamendoSearch, jamendoDetail } from '../jamendo'

vi.mock('axios', () => ({ default: { get: vi.fn() } }))

const client = 'test-fixture-id'
const row = {
  id: '1848357',
  name: 'mañana será tarde',
  artist_name: 'fankel',
  duration: 272,
  audio: 'https://prod-1.storage.jamendo.com/?trackid=1848357&format=mp31&from=app-' + client,
  audiodownload: 'https://prod-1.storage.jamendo.com/download/track/1848357/mp32/',
  album_image: 'https://usercontent.jamendo.com/?type=album&id=368084',
  license_ccurl: 'http://creativecommons.org/licenses/by-nc-nd/3.0/',
  musicinfo: { tags: { genres: ['jazz'] } },
}
const request = (params, clientId = client, method = 'GET') =>
  onRequest({
    request: { method, url: 'https://example.org/api/jamendo?' + params },
    env: { JAMENDO_CLIENT_ID: clientId },
  })
const success = (...results) => Response.json({ headers: { status: 'success', code: 0 }, results })

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn())
  axios.get.mockReset()
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('Jamendo 代理', () => {
  it('未配置时不触发上游调用，也不产生 HTTP 故障', async () => {
    const res = await request('limit=5', '   ')
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ configured: false, results: [] })
    expect(fetch).not.toHaveBeenCalled()
  })

  it.each([
    'client_id=other',
    'q=x&q=y',
    'id=12&q=foo',
    'limit=201',
    'limit=0',
    'id=abc',
    'q=%20',
    'q=' + 'a'.repeat(201),
  ])('拒绝非法参数 %s', async (params) => {
    expect((await request(params)).status).toBe(400)
    expect(fetch).not.toHaveBeenCalled()
  })
  it('限制 GET', async () => {
    expect((await request('', client, 'POST')).status).toBe(405)
    expect(fetch).not.toHaveBeenCalled()
  })
  it('仅提供可流播曲目，保留署名与许可链接且不泄露客户端 ID', async () => {
    fetch.mockResolvedValueOnce(
      success(
        row,
        { ...row, id: '9', audio: '' },
        { ...row, id: '10', audio: 'https://jamendo.com.invalid/example.mp3' },
        null,
      ),
    )
    const res = await request('limit=3')
    const url = new URL(fetch.mock.calls[0][0])
    expect(url.origin + url.pathname).toBe('https://api.jamendo.com/v3.0/tracks/')
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      client_id: client,
      order: 'popularity_week',
      limit: '3',
    })
    const data = await res.json()
    expect(JSON.stringify(data)).not.toContain(client)
    expect(data.results).toHaveLength(1)
    expect(data.results[0]).toMatchObject({
      source: 'jamendo',
      trackId: 'jamendo:1848357',
      artistName: 'fankel',
      trackName: row.name,
      trackViewUrl: 'https://www.jamendo.com/track/1848357',
      streamUrl: 'https://prod-1.storage.jamendo.com/?trackid=1848357&format=mp31',
      trackTimeMillis: 272000,
      primaryGenreName: 'jazz',
      licenseUrl: 'https://creativecommons.org/licenses/by-nc-nd/3.0/',
      artworkUrl300: row.album_image,
    })
    expect(data.results[0]).not.toHaveProperty('previewUrl')
  })
  it('搜索按相关度返回，保留特殊字符，详情按原始 ID 匹配', async () => {
    fetch
      .mockResolvedValueOnce(success(row))
      .mockResolvedValueOnce(success(row, { ...row, id: '43' }))
    await request('q=R%26B+中文&limit=2')
    const params = new URL(fetch.mock.calls[0][0]).searchParams
    expect(params.get('search')).toBe('R&B 中文')
    expect(params.has('order')).toBe(false)
    const detail = await (await request('id=43')).json()
    expect(new URL(fetch.mock.calls[1][0]).searchParams.get('id')).toBe('43')
    expect(detail.results.map((song) => song.trackId)).toEqual(['jamendo:43'])
  })
  it('区分业务异常、HTTP 限流和超时，隐藏上游错误内容', async () => {
    fetch
      .mockResolvedValueOnce(
        Response.json({ headers: { status: 'failed', error_message: client }, results: [] }),
      )
      .mockResolvedValueOnce(new Response(client, { status: 429 }))
      .mockRejectedValueOnce(new Error('timeout'))
    const err = await request('')
    expect(err.status).toBe(502)
    expect(await err.text()).not.toContain(client)
    expect((await request('')).status).toBe(429)
    vi.spyOn(globalThis.AbortSignal, 'timeout').mockReturnValueOnce(globalThis.AbortSignal.abort())
    expect((await request('')).status).toBe(504)
  })
})

describe('Jamendo 客户端', () => {
  it('未配置时将状态交给聚合层降级', async () => {
    axios.get.mockResolvedValue({ data: { configured: false, results: [] } })
    for (const load of [
      () => jamendoDetail('12'),
      () => jamendoSearch('jazz'),
      () => jamendoTrending(),
    ]) {
      await expect(load()).rejects.toThrow('JAMENDO_NOT_CONFIGURED')
    }
  })
  it('仅查询同源接口，详情无结果返回 null', async () => {
    const item = { source: 'jamendo', trackId: 'jamendo:42' }
    axios.get.mockResolvedValue({ data: { configured: true, results: [item] } })
    expect(await jamendoSearch(' jazz ', 3)).toEqual([item])
    expect(await jamendoTrending(4)).toEqual([item])
    expect(await jamendoDetail('42')).toEqual(item)
    expect(axios.get.mock.calls.map(([url, config]) => [url, config.params])).toEqual([
      ['/api/jamendo', { q: 'jazz', limit: 3 }],
      ['/api/jamendo', { limit: 4 }],
      ['/api/jamendo', { id: '42' }],
    ])
    axios.get.mockResolvedValueOnce({ data: { configured: true, results: [] } })
    expect(await jamendoDetail('43')).toBeNull()
    expect(await jamendoDetail('bad')).toBeNull()
    expect(await jamendoSearch(' ')).toEqual([])
    expect(axios.get).toHaveBeenCalledTimes(4)
  })
  it('错误部署返回 HTML 时不得当成无结果', async () => {
    axios.get.mockResolvedValue({ data: '<html></html>' })
    await expect(jamendoTrending()).rejects.toThrow('INVALID_RESPONSE')
  })
})
