import { beforeEach, describe, expect, it, vi } from 'vitest'
import { audiusDetail, audiusSearch, audiusTrending } from '../audius'
import { jamendoDetail, jamendoSearch, jamendoTrending } from '../jamendo'

vi.mock('../audius', () => ({
  audiusDetail: vi.fn(),
  audiusSearch: vi.fn(),
  audiusTrending: vi.fn(),
}))
vi.mock('../jamendo', () => ({
  jamendoDetail: vi.fn(),
  jamendoSearch: vi.fn(),
  jamendoTrending: vi.fn(),
}))
let api
const primary = [1, 2, 3, 4].map((id) => ({ trackId: 'audius:' + id }))
const extra = [1, 2, 3].map((id) => ({ trackId: 'jamendo:' + id }))
beforeEach(async () => {
  vi.resetModules()
  vi.resetAllMocks()
  api = await import('../fullMusic')
})

describe('整曲聚合', () => {
  it('热门按 2:1 混排，保留来源不同但编号相同的歌曲，并合并相同请求', async () => {
    audiusTrending.mockResolvedValue(primary)
    jamendoTrending.mockResolvedValue(extra)
    const [one, two] = await Promise.all([api.fullCatalog('', 6), api.fullCatalog('', 6)])
    expect(one.tracks.map((song) => song.trackId)).toEqual([
      'audius:1',
      'audius:2',
      'jamendo:1',
      'audius:3',
      'audius:4',
      'jamendo:2',
    ])
    expect(one).toEqual(two)
    expect(audiusTrending).toHaveBeenCalledOnce()
    expect(jamendoTrending).toHaveBeenCalledOnce()
  })
  it('Audius 无结果时由 Jamendo 补齐，保留搜索词', async () => {
    audiusSearch.mockResolvedValue([])
    jamendoSearch.mockResolvedValue(extra)
    const result = await api.fullCatalog('  Jazz ', 2)
    expect(result.tracks).toEqual(extra.slice(0, 2))
    expect(audiusSearch).toHaveBeenCalledWith('Jazz', 2)
    expect(jamendoSearch).toHaveBeenCalledWith('Jazz', 2)
  })
  it('单一来源失败可重试，并复用成功的返回值', async () => {
    audiusSearch.mockRejectedValueOnce(new Error('timeout')).mockResolvedValueOnce(primary)
    jamendoSearch.mockResolvedValue(extra)
    expect(await api.fullCatalog('folk')).toMatchObject({
      tracks: extra,
      failed: 'Audius',
      providers: 'Jamendo',
    })
    expect((await api.fullCatalog('folk')).tracks).toHaveLength(7)
    expect(jamendoSearch).toHaveBeenCalledOnce()
  })
  it('未配置 Jamendo 时只查一次配置，不把主音源的故障当作空搜索', async () => {
    audiusTrending.mockResolvedValue(primary)
    jamendoTrending.mockRejectedValue(new Error('JAMENDO_NOT_CONFIGURED'))
    expect(await api.fullCatalog()).toMatchObject({
      tracks: primary,
      failed: '',
      providers: 'Audius',
    })
    audiusSearch.mockRejectedValue(new Error('network'))
    await expect(api.fullCatalog('x')).rejects.toThrow('network')
    expect(jamendoSearch).not.toHaveBeenCalled()
  })
  it('Jamendo 超时仍可展示 Audius，双源失败时保留错误', async () => {
    jamendoSearch.mockRejectedValue(new Error('timeout'))
    audiusSearch.mockResolvedValueOnce(primary).mockRejectedValueOnce(new Error('offline'))
    expect(await api.fullCatalog('rock')).toMatchObject({
      tracks: primary,
      failed: 'Jamendo',
      providers: 'Audius',
    })
    await expect(api.fullCatalog('jazz')).rejects.toThrow('offline')
  })
  it('详情只请求对应平台', async () => {
    audiusDetail.mockResolvedValue(primary[0])
    jamendoDetail.mockResolvedValue(extra[0])
    expect(await api.fullDetail('audius:1')).toEqual(primary[0])
    expect(await api.fullDetail('jamendo:1')).toEqual(extra[0])
    expect(await api.fullDetail('audius:1:2')).toBeNull()
    expect(await api.fullDetail('unknown:1')).toBeNull()
    expect(audiusDetail).toHaveBeenCalledOnce()
    expect(jamendoDetail).toHaveBeenCalledOnce()
  })
})
