import axios from 'axios'

async function tracks(params) {
  const { data } = await axios.get('/api/jamendo', { params, timeout: 8500 })
  if (data?.configured === false) throw new Error('JAMENDO_NOT_CONFIGURED')
  if (!Array.isArray(data?.results)) throw new Error('INVALID_RESPONSE')
  return data.results
}

export function jamendoTrending(limit = 12) {
  return tracks({ limit })
}

export async function jamendoSearch(term, limit = 20) {
  const q = term.trim()
  return q ? tracks({ q, limit }) : []
}

export async function jamendoDetail(id) {
  if (!/^[1-9]\d{0,14}$/.test(id)) return null
  const [song] = await tracks({ id })
  return song ?? null
}
