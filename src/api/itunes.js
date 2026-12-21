export const ITUNES_URL = 'https://itunes.apple.com'

export function validSongIds(ids) {
  return (
    Array.isArray(ids) &&
    ids.length > 0 &&
    ids.length <= 20 &&
    ids.every((id) => /^[1-9]\d*$/.test(id))
  )
}

// Both the browser and the proxy must distinguish a valid empty catalog from
// an HTML fallback page, a throttling response, or an unexpected payload.
export function readResults(data, entity) {
  const rows = data?.results
  if (!Array.isArray(rows)) throw new Error('INVALID_RESPONSE')

  const valid = rows.filter((item) => {
    if (entity === 'musicArtist') return item?.artistId && typeof item.artistName === 'string'
    if (entity === 'album') return item?.collectionId && typeof item.collectionName === 'string'
    return item?.trackId && typeof item.trackName === 'string'
  })
  if (rows.length && !valid.length) throw new Error('INVALID_RESPONSE')
  return valid
}
