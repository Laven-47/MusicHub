import { effectScope } from 'vue'
import { describe, expect, it } from 'vitest'
import { useResource } from '../useResource'

describe('页面请求状态', () => {
  it('较早的慢请求和异常不会覆盖新查询', async () => {
    const scope = effectScope()
    const result = scope.run(() => useResource())
    let finish, fail
    const first = result.load(
      () =>
        new Promise((resolve) => {
          finish = resolve
        }),
    )
    const second = result.load(
      () =>
        new Promise((_, reject) => {
          fail = reject
        }),
    )
    const third = result.load(async () => ['最新'])
    await third
    finish(['过期'])
    fail(new Error('过期'))
    await Promise.all([first, second])
    expect(result.data.value).toEqual(['最新'])
    expect(result.error.value).toBe('')
    expect(result.loading.value).toBe(false)
    scope.stop()
  })
  it('清空搜索、切换路由时忽略请求结果', async () => {
    const scope = effectScope()
    const result = scope.run(() => useResource())
    const pending = result.load(async () => ['旧搜索'])
    result.reset()
    await pending
    expect(result.data.value).toEqual([])
    expect(result.loading.value).toBe(false)
    const leaving = result.load(async () => ['离开页面'])
    scope.stop()
    await leaving
    expect(result.data.value).toEqual([])
  })
})
