import axios from 'axios'
import { createContext, useContext } from 'react'

export interface Movie {
  id: number | string
  name: string
  year: number
  cities: string[]
  poster?: string
  genre?: string
  language?: string
  runtime?: number
  certificate?: string
  trailer?: string
  cover?: string
  imdb?: string
  score?: string
  cast?: string[]
  director?: string
  description?: string
}
export interface Show {
  id: number
  movie: number
  venue: number
  theatre: string
  city: string
  address: string
  day: string
  time: string
  format: string
  price: number
  source: string
}
export interface Seat {
  id: number
  label: string
  available: boolean
}
export interface Ticket {
  id: number
  name: string
  theatre: string
  city: string
  day: string
  time: string
  seats: string
  status: string
  total: number
}
export interface Account {
  accessToken: string
  email: string
}
interface Session {
  movies: Movie[]
  shows: Show[]
  city: string
  choose: () => void
  account: Account | null
  login: (user: Account | null) => void
}
export const Catalogue = createContext<Session>(null!)
export const useCinema = () => useContext(Catalogue)
export const api = axios.create({ baseURL: '/api', timeout: 15000 })
export const auth = (user: Account) => ({ headers: { Authorization: 'Bearer ' + user.accessToken } })
export const clean = (value: string) =>
  value
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '')
export const time = (t: string) =>
  new Date('2000-01-01T' + t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
export const day = (d: string) =>
  new Date(d + 'T12:00:00').toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
export const runtime = (min?: number) => (min ? Math.floor(min / 60) + 'h ' + (min % 60) + 'm' : '')
export function groupShows(shows: Show[], key: 'movie' | 'venue') {
  const groups = new Map<number, Show[]>()
  for (const show of shows) {
    const group = groups.get(show[key]) ?? []
    group.push(show)
    groups.set(show[key], group)
  }
  return Array.from(groups.values())
}

const metaBase = 'https://v3-cinemeta.strem.io/'
interface Meta {
  id: string
  name: string
  poster?: string
  background?: string
  releaseInfo: string
  genres?: string[]
  description?: string
  imdbRating?: string
  cast?: string[]
  director?: string[]
  runtime?: string
  trailers?: { source: string; type: string }[]
}
function fromMeta(m: Meta): Movie {
  const video = m.trailers?.find((t) => t.type === 'Trailer' && /^[\w-]{11}$/.test(t.source))
  return {
    id: m.id,
    imdb: m.id,
    name: m.name,
    poster: m.poster,
    cover: m.background,
    year: parseInt(m.releaseInfo),
    genre: m.genres?.join('/'),
    runtime: parseInt(m.runtime || ''),
    description: m.description,
    score: m.imdbRating,
    cast: m.cast,
    cities: [],
    director: m.director?.join(', '),
    trailer: video && 'https://www.youtube.com/watch?v=' + video.source,
  }
}
export async function searchArchive(q: string, signal: AbortSignal) {
  const response = await axios.get<{ metas: Meta[] }>(
    metaBase + 'catalog/movie/top/search=' + encodeURIComponent(q) + '.json',
    { signal, timeout: 10000 },
  )
  return (response.data.metas || [])
    .filter((m) => /^tt\d+$/.test(m.id))
    .slice(0, 20)
    .map(fromMeta)
}
export async function archiveDetails(id: string, signal: AbortSignal) {
  const { data } = await axios.get<{ meta: Meta }>(metaBase + 'meta/movie/' + id + '.json', {
    signal,
    timeout: 10000,
  })
  return fromMeta(data.meta)
}
