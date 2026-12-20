import { describe, expect, it } from 'vitest'
import { getDomesticTerms, getRecommendationTerms } from '../recommendations'

describe('getRecommendationTerms', () => {
  it('matches a rule by favorite artist name', () => {
    const favorites = [{ artistName: '周杰伦', trackName: '晴天' }]
    expect(getRecommendationTerms({ favorites })).toEqual(['林俊杰', '方大同', '王力宏'])
  })

  it('matches rules case-insensitively', () => {
    const favorites = [{ artistName: 'Taylor Swift', trackName: 'Blank Space' }]
    const searchHistory = ['TAYLOR SWIFT']
    expect(getRecommendationTerms({ favorites, searchHistory })).toEqual([
      'Ed Sheeran',
      'Olivia Rodrigo',
      'Ariana Grande',
    ])
  })

  it('falls back to search history when no rule matches', () => {
    const searchHistory = ['张学友', '李荣浩']
    expect(getRecommendationTerms({ searchHistory })).toEqual(['张学友', '李荣浩'])
  })

  it('trims and drops empty history entries in the fallback', () => {
    const searchHistory = [' 张学友 ', '', '  ']
    expect(getRecommendationTerms({ searchHistory })).toEqual(['张学友'])
  })

  it('falls back to default terms when there are no signals', () => {
    expect(getRecommendationTerms()).toEqual(['Taylor Swift', '周杰伦', '林俊杰'])
  })
})

it('uses the same recommendation rule for traditional artist names', () => {
  const favorites = [{ artistName: '周杰倫', trackName: '晴天' }]
  expect(getRecommendationTerms({ favorites })).toEqual(['林俊杰', '方大同', '王力宏'])
})

describe('getDomesticTerms', () => {
  it('starts the domestic catalog with three Chinese artists', () => {
    expect(getDomesticTerms()).toEqual(['陈奕迅', '孙燕姿', '许嵩'])
  })

  it('prioritizes the newest favorite and search, ignoring duplicate artists across sources', () => {
    const favorites = [
      { artistName: ' 林俊杰 ', source: 'tencent' },
      { artistName: '林俊杰', source: 'netease' },
      { artistName: '周深' },
    ]
    const searchHistory = [' 七里香 ', '五月天']
    expect(getDomesticTerms({ favorites, searchHistory })).toEqual(['林俊杰', '七里香', '周深'])
  })

  it('fills gaps after removing invalid and repeated terms', () => {
    const favorites = [{}, { artistName: ' ' }]
    const searchHistory = ['许嵩', '许嵩', '']
    expect(getDomesticTerms({ favorites, searchHistory })).toEqual(['许嵩', '陈奕迅', '孙燕姿'])
  })
})
