import axios from 'axios'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { audiusDetail, audiusSearch, audiusTrending } from '../audius'

vi.mock('axios', () => ({ default: { get: vi.fn() } }))

const track = {
  id: 'G0wyE',
  title: ' Kliptown Empyrean ',
  user: { id: 'xz4', name: 'Skrillex' },
  is_streamable: true,
  access: { stream: true },
  is_stream_gated: false,
  duration: 226,
  release_date: '2020-10-23',
  genre: 'Electronic',
  permalink: '/Skrillex/kliptown-empyrean-98562',
  artwork: { '480x480': 'https://example.org/cover.jpg' },
  stream: { url: 'https://example.org/temporary?signature=expired' },
}
const response = (data) => ({ data: { data } })

beforeEach(() => {
  axios.get.mockReset()
  vi.stubEnv('VITE_AUDIUS_API_KEY', '')
})
afterEach(() => vi.unstubAllEnvs())

describe('Audius', () => {
  it('匿名获取热门歌曲并使用稳定的流播地址，忽略临时签名', async () => {
    axios.get.mockResolvedValueOnce(response([track, track]))
    const songs = await audiusTrending(20)
    expect(axios.get).toHaveBeenCalledWith('/tracks/trending', {
      baseURL: 'https://api.audius.co/v1',
      params: { limit: 20, app_name: 'MusicHub' },
      timeout: expect.any(Number),
    })
    expect(songs).toMatchObject([
      {
        source: 'audius',
        trackId: 'audius:G0wyE',
        trackName: 'Kliptown Empyrean',
        artistName: 'Skrillex',
        trackTimeMillis: 226000,
        artworkUrl300: 'https://example.org/cover.jpg',
        trackViewUrl: 'https://audius.co/Skrillex/kliptown-empyrean-98562',
        streamUrl: 'https://api.audius.co/v1/tracks/G0wyE/stream?app_name=MusicHub',
      },
    ])
    expect(songs[0]).not.toHaveProperty('previewUrl')
  })

  it('仅使用公开 API key，按原文搜索，允许缺少封面', async () => {
    vi.stubEnv('VITE_AUDIUS_API_KEY', 'public-key')
    axios.get.mockResolvedValueOnce(response([{ ...track, artwork: null }]))
    const [song] = await audiusSearch('  夜 & 星  ', 60)
    expect(axios.get).toHaveBeenCalledWith(
      '/tracks/search',
      expect.objectContaining({
        params: { query: '夜 & 星', limit: 60, app_name: 'MusicHub', api_key: 'public-key' },
      }),
    )
    expect(new URL(song.streamUrl).searchParams.get('api_key')).toBe('public-key')
    expect(song.artworkUrl300).toBeFalsy()
  })

  it('排除受限制、付费、隐藏和未经授权的曲目', async () => {
    const restricted = [
      { is_streamable: false },
      { access: { stream: false } },
      { access: undefined },
      { is_stream_gated: true },
      { stream_conditions: { usdc_purchase: { price: 500 } } },
      { is_unlisted: true },
      { is_delete: true },
      { is_scheduled_release: true },
      { is_available: false },
      { user: { name: 'x', is_deactivated: true } },
    ]
    axios.get.mockResolvedValueOnce(
      response(restricted.map((item, i) => ({ ...track, ...item, id: 't' + i }))),
    )
    expect(await audiusSearch('x')).toEqual([])
    axios.get.mockResolvedValueOnce(response({ ...track, is_stream_gated: true }))
    expect(await audiusDetail(track.id)).toBeNull()
  })

  it('按来源 ID 查询详情，保留原专辑链接', async () => {
    axios.get.mockResolvedValueOnce(
      response({
        ...track,
        album_backlink: { playlist_id: 7, playlist_name: 'Test', permalink: '/artist/album/test' },
      }),
    )
    expect(await audiusDetail(track.id)).toMatchObject({
      trackId: 'audius:G0wyE',
      collectionName: 'Test',
      collectionViewUrl: 'https://audius.co/artist/album/test',
    })
    expect(axios.get.mock.calls[0][0]).toBe('/tracks/G0wyE')
    axios.get.mockRejectedValueOnce({ response: { status: 404 } })
    expect(await audiusDetail(track.id)).toBeNull()
  })

  it('拒绝非法详情路径和空关键词，不发起请求', async () => {
    expect(await audiusDetail('../stream')).toBeNull()
    expect(await audiusSearch('   ')).toEqual([])
    expect(axios.get).not.toHaveBeenCalled()
  })

  it('区分异常与空结果，保留状态码供上层重试逻辑使用', async () => {
    axios.get
      .mockResolvedValueOnce({ data: '<html>' })
      .mockResolvedValueOnce(response([{}]))
      .mockResolvedValueOnce(response([]))
      .mockRejectedValueOnce({ response: { status: 429 } })
    await expect(audiusTrending()).rejects.toThrow('INVALID_RESPONSE')
    await expect(audiusTrending()).rejects.toThrow('INVALID_RESPONSE')
    expect(await audiusTrending()).toEqual([])
    await expect(audiusDetail(track.id)).rejects.toMatchObject({ response: { status: 429 } })
  })
})
