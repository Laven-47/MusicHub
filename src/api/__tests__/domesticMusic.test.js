import { beforeEach, describe, expect, it, vi } from 'vitest'
import axios from 'axios'

vi.mock('axios', () => ({ default: { get: vi.fn() } }))

const primary = 'https://meting-api-omega.vercel.app/api'
const mirror = 'https://api.qijieya.cn/meting/'
const vkeys = 'https://api.vkeys.cn/v2/music/'
const url = (base, id) => base + '?server=netease&type=url&id=' + id
const row = {
  title: '晴天 (原唱 周杰伦)',
  author: 'RyaVocal',
  url: url(primary, 2668397359),
  pic: 'http://p2.music.126.net/path/109951170413587092.jpg',
}
const alternate = {
  name: 'Will',
  artist: '梶浦由記',
  url: url(mirror, 591321),
  pic: mirror + '?server=netease&type=pic&id=109951170423411973',
}
let api

beforeEach(async () => {
  vi.resetModules()
  axios.get.mockReset()
  api = await import('../domesticMusic')
})

describe('网易云音乐 · Meting', () => {
  it('合并热门请求并按调用方限制条数，保留来源、歌手和实际版本', async () => {
    axios.get.mockResolvedValueOnce({ data: [row, row, alternate] })
    const [preview, all] = await Promise.all([api.domesticCatalog('', 1), api.domesticCatalog()])
    expect(axios.get).toHaveBeenCalledOnce()
    expect(axios.get.mock.calls[0][1].params).toEqual({
      server: 'netease',
      type: 'playlist',
      id: '3778678',
    })
    expect(preview).toEqual([all[0]])
    expect(all).toHaveLength(2)
    expect(all[0]).toMatchObject({
      source: 'netease',
      trackId: 'netease:2668397359',
      trackName: row.title,
      artistName: row.author,
      artworkUrl300: 'https://p2.music.126.net/path/109951170413587092.jpg?param=300y300',
      streamUrl: url(mirror, 2668397359),
      fallbackUrl: url(primary, 2668397359),
      trackViewUrl: 'https://music.163.com/song?id=2668397359',
    })
    expect(all[0].trackTimeMillis).toBeUndefined()
  })
  it('查歌保留特殊字符，过滤无效编号、跨站地址及非歌曲 URL', async () => {
    axios.get.mockResolvedValueOnce({
      data: [
        null,
        { ...row, url: url(primary, '123abc') },
        { ...row, url: url('https://other.example', 12) },
        { ...row, url: row.url.replace('url', 'lrc') },
        { ...row, url: row.url.replace('netease', 'tencent') },
        { ...row, pic: 'https://p1.music.126.net.evil.example/image' },
      ],
    })
    const songs = await api.domesticCatalog('  R&B + 中文  ')
    expect(songs).toHaveLength(1)
    expect(songs[0].artworkUrl300).toBe('')
    expect(axios.get.mock.calls[0][1].params).toEqual({
      server: 'netease',
      type: 'search',
      id: 'R&B + 中文',
    })
  })
  it.each([[], '<html>error</html>', [{ url: 'bad' }]])(
    '热门歌单异常或为空时使用备用网关 %j',
    async (data) => {
      axios.get.mockResolvedValueOnce({ data }).mockResolvedValueOnce({ data: [alternate] })
      const [song] = await api.domesticCatalog()
      expect(axios.get.mock.calls[1][0]).toBe(mirror)
      expect(song).toMatchObject({
        trackName: 'Will',
        artistName: alternate.artist,
        artworkUrl600: alternate.pic + '&cover=600',
      })
    },
  )
  it('按歌曲编号查详情，备用响应只取匹配项', async () => {
    axios.get
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce({ data: [row, alternate] })
    expect(await api.domesticDetail('netease:591321')).toMatchObject({ trackName: 'Will' })
    expect(axios.get.mock.calls[1][1].params).toEqual({
      server: 'netease',
      type: 'song',
      id: '591321',
    })
    axios.get.mockResolvedValueOnce({ data: [alternate] })
    expect(await api.domesticDetail('netease:1')).toBeNull()
  })
  it.each(['tencent:123', 'netease:12#', 'netease:0', 'netease:1:2', '123'])(
    '拒绝其他来源或错误的详情编号 %s',
    async (id) => {
      expect(await api.domesticDetail(id)).toBeNull()
      expect(axios.get).not.toHaveBeenCalled()
    },
  )
  it('搜索失败时通过国内目录恢复，并沿用网易云歌曲的两条播放线路', async () => {
    axios.get.mockRejectedValueOnce(new Error('timeout')).mockResolvedValueOnce({
      data: {
        code: 200,
        data: [
          { id: 591321, song: 'Will', singer: '梶浦由記', url: 'http://untrusted.example/file' },
        ],
      },
    })
    const [song] = await api.domesticCatalog('Will')
    expect(axios.get.mock.calls[1][0]).toBe(vkeys + 'netease')
    expect(song).toMatchObject({
      trackId: 'netease:591321',
      streamUrl: url(mirror, 591321),
      fallbackUrl: url(primary, 591321),
    })
  })
  it('区分空搜索与限流，不向其他接口重复请求', async () => {
    axios.get
      .mockResolvedValueOnce({ data: [] })
      .mockRejectedValueOnce({ response: { status: 429 } })
    expect(await api.domesticCatalog('空')).toEqual([])
    await expect(api.domesticCatalog('限流')).rejects.toMatchObject({ response: { status: 429 } })
    expect(axios.get).toHaveBeenCalledTimes(2)
  })
  it('双线路失败后允许重新查询', async () => {
    axios.get
      .mockRejectedValueOnce(new Error('error'))
      .mockResolvedValueOnce({ data: { code: 503, data: [] } })
      .mockResolvedValueOnce({ data: [row] })
    await expect(api.domesticCatalog('晴天')).rejects.toThrow('INVALID_RESPONSE')
    expect(await api.domesticCatalog('晴天')).toHaveLength(1)
  })
})
describe('QQ 音乐外链', () => {
  it('按需获取，限制外链目标并忽略临时音频地址', async () => {
    const entry = {
      mid: '0039MnYb0qxYhV',
      song: '晴天',
      singer: '周杰伦',
      url: 'https://example.org/temp',
      cover: 'https://y.qq.com/music/photo_new/T002R800x800M000000MkMni19ClKG.jpg',
    }
    axios.get.mockResolvedValueOnce({
      data: { code: 200, data: [entry, entry, { ...entry, mid: '../a' }] },
    })
    expect(await api.qqSearch('  ')).toEqual([])
    const songs = await api.qqSearch(' 晴天 ')
    expect(axios.get).toHaveBeenCalledOnce()
    expect(axios.get.mock.calls[0][0]).toBe(vkeys + 'tencent')
    expect(songs).toEqual([
      {
        source: 'tencent',
        trackId: 'tencent:0039MnYb0qxYhV',
        trackName: '晴天',
        artistName: '周杰伦',
        trackViewUrl: 'https://y.qq.com/n/ryqq/songDetail/0039MnYb0qxYhV',
        artworkUrl300: 'https://y.gtimg.cn/music/photo_new/T002R300x300M000000MkMni19ClKG.jpg',
      },
    ])
  })
})
