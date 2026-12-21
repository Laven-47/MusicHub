// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { onRequest } from '../../../functions/api/[endpoint].js'

const origin = 'https://musichub.example'
const song = { trackId: 42, trackName: '试听' }

function handle(path, method = 'GET', waitUntil) {
  return onRequest({ request: new globalThis.Request(origin + path, { method }), waitUntil })
}

beforeEach(() => vi.stubGlobal('fetch', vi.fn()))
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('音乐代理', () => {
  it('仅向指定地址转发音乐搜索参数，保留特殊字符', async () => {
    fetch.mockResolvedValueOnce(Response.json({ results: [song] }))
    const res = await handle('/api/search?country=TW&term=R%26B+中文&limit=8')
    expect(await res.json()).toEqual({ results: [song], resultCount: 1 })
    const url = new URL(fetch.mock.calls[0][0])
    expect(url.origin + url.pathname).toBe('https://itunes.apple.com/search')
    expect(Object.fromEntries(url.searchParams)).toEqual({
      country: 'TW',
      term: 'R&B 中文',
      limit: '8',
      media: 'music',
      entity: 'song',
    })
    expect(res.headers.get('cache-control')).toContain('max-age=300')
  })

  it.each([
    ['/api/download?url=abc', 404],
    ['/api/search?term=x&callback=fn', 400],
    ['/api/search?term=x&term=y', 400],
    ['/api/search?term=x&country=US', 400],
    ['/api/search?term=x&entity=podcast', 400],
    ['/api/search?term=x&limit=201', 400],
    ['/api/search?term=%20', 400],
    ['/api/lookup?id=1,x', 400],
    ['/api/lookup?id=' + new Array(21).fill('42').join(','), 400],
    ['/api/lookup?id=42', 405, 'POST'],
  ])('拒绝无效请求 %s', async (path, status, method) => {
    const res = await handle(path, method)
    expect(res.status).toBe(status)
    expect(fetch).not.toHaveBeenCalled()
  })

  it('允许一次请求 20 个歌曲 ID', async () => {
    const ids = Array.from({ length: 20 }, (_, i) => i + 1).join(',')
    fetch.mockResolvedValueOnce(Response.json({ results: [] }))
    const res = await handle('/api/lookup?id=' + ids)
    expect(res.status).toBe(200)
    expect(new URL(fetch.mock.calls[0][0]).searchParams.get('id')).toBe(ids)
    expect(res.headers.get('cache-control')).toContain('max-age=60')
  })

  it('限流状态优先于正文解析并原样透传重试时间', async () => {
    fetch.mockResolvedValueOnce(
      new Response('Too many requests', { status: 429, headers: { 'Retry-After': '15' } }),
    )
    const res = await handle('/api/lookup?id=42')
    expect(res.status).toBe(429)
    expect(res.headers.get('retry-after')).toBe('15')
    expect(res.headers.get('cache-control')).toBe('no-store')
  })

  it('异常响应与超时分别返回 502 和 504', async () => {
    fetch
      .mockResolvedValueOnce(new Response('<html>error</html>'))
      .mockRejectedValueOnce(new Error('timeout'))
    expect((await handle('/api/lookup?id=42')).status).toBe(502)
    vi.spyOn(globalThis.AbortSignal, 'timeout').mockReturnValueOnce(globalThis.AbortSignal.abort())
    expect((await handle('/api/search?term=test')).status).toBe(504)
  })

  it('Pages 以标准化参数缓存，详情的地区不同则不命中', async () => {
    const entries = new Map()
    vi.stubGlobal('caches', {
      default: {
        match: async (key) => entries.get(key)?.clone(),
        put: async (key, response) => entries.set(key, response),
      },
    })
    fetch.mockImplementation(async () => Response.json({ results: [song] }))
    const waitUntil = vi.fn()
    await handle('/api/lookup?id=42', 'GET', waitUntil)
    await handle('/api/lookup?id=42&country=CN')
    await handle('/api/lookup?id=42&country=TW')
    expect(waitUntil).toHaveBeenCalledTimes(1)
    expect(fetch).toHaveBeenCalledTimes(2)
    expect(fetch.mock.calls[0][0]).toBe('https://itunes.apple.com/lookup?country=CN&id=42')
  })
})
