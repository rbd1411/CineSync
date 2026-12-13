import { useState, useEffect } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ChevronRight, SlidersHorizontal } from 'lucide-react'
import Hero from '../components/Hero'
import MovieGrid from '../components/MovieGrid'
import { clean, day, groupShows, searchArchive, useCinema, type Movie } from '../services/api'

function SearchResults({ q }: { q: string }) {
  const { movies, city, shows } = useCinema()
  const [remote, setRemote] = useState<Movie[]>([])
  const needle = clean(q)
  const [status, setStatus] = useState(needle ? 'Searching the movie archive…' : 'Enter a movie or theatre name.')
  const matches = movies.filter((m) => needle && clean(m.name).includes(needle))
  const venues = groupShows(shows, 'venue').filter(([s]) => needle && clean(s.theatre).includes(needle))
  const nearby = matches.filter((m) => m.cities.includes(city))
  const other = matches.filter((m) => !m.cities.includes(city))
  useEffect(() => {
    if (!needle) return
    const c = new AbortController()
    searchArchive(q, c.signal)
      .then((results) => {
        if (!c.signal.aborted) {
          setRemote(
            results.filter(
              (f) =>
                !movies.some(
                  (m) => m.imdb === f.imdb || (clean(m.name) === clean(f.name) && m.year === f.year),
                ),
            ),
          )
          setStatus('')
        }
      })
      .catch(() => {
        if (!c.signal.aborted)
          setStatus('The movie archive is temporarily unavailable. Please try again.')
      })
    return () => c.abort()
  }, [q, needle, movies])
  return (
    <main className="wrap page">
      <h1>Results for “{q}”</h1>
      {nearby.length > 0 && (
        <>
          <h2>Playing in {city}</h2>
          <MovieGrid movies={nearby} />
        </>
      )}
      {venues.length > 0 && (
        <>
          <h2>Theatres in {city}</h2>
          <div className="list">
            {venues.map(([s]) => (
              <Link key={s.venue} to={'/theatres/' + s.venue}>
                {s.theatre}
                <ChevronRight />
              </Link>
            ))}
          </div>
        </>
      )}
      {other.length + remote.length > 0 && (
        <>
          <h2>More movies</h2>
          <MovieGrid movies={[...other, ...remote]} />
        </>
      )}
      {status ? (
        <p className="muted message" role="status">
          {status}
        </p>
      ) : (
        !venues.length &&
        !matches.length &&
        !remote.length && (
          <p className="message">No matches found. Try a shorter title or a different city.</p>
        )
      )}
    </main>
  )
}

function NowShowing() {
  const { movies, city, shows } = useCinema()
  const [language, setLanguage] = useState('')
  const [genre, setGenre] = useState('')
  const local = movies.filter((m) => m.cities.includes(city))
  const languages = [...new Set(local.flatMap((m) => m.language?.split(', ') || []))].sort()
  const genres = [...new Set(local.flatMap((m) => m.genre?.split('/') || []))].sort()
  const visible = local.filter(
    (m) =>
      (!language || m.language?.split(', ').includes(language)) &&
      (!genre || m.genre?.split('/').includes(genre)),
  )
  const featured = [
    'Eetha',
    'Ramayana',
    'Dear D',
    'Vrushakarma',
    'Dune: Part Two (2024)',
    'Godzilla Minus Zero',
  ]
    .flatMap((name) => local.filter((m) => m.name === name && m.cover))
    .slice(0, 4)
  return (
    <main className="wrap home">
      {featured.length > 0 && <Hero films={featured} />}
      <div className="between catalogue-heading">
        <div>
          <h2>Now showing in {city}</h2>
          <p className="muted">
            {visible.length} movies · {day(shows[0].day)}
          </p>
        </div>
        <div className="filters">
          <SlidersHorizontal size={17} />
          <select aria-label="Language" value={language} onChange={(e) => setLanguage(e.target.value)}>
            <option value="">All languages</option>
            {languages.map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
          <select aria-label="Genre" value={genre} onChange={(e) => setGenre(e.target.value)}>
            <option value="">All genres</option>
            {genres.map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
        </div>
      </div>
      {visible.length ? (
        <MovieGrid movies={visible} />
      ) : (
        <p className="empty">
          No films match both filters.{' '}
          <button
            className="link"
            onClick={() => {
              setLanguage('')
              setGenre('')
            }}
          >
            Reset filters
          </button>
        </p>
      )}
    </main>
  )
}
export default function Home() {
  const [params] = useSearchParams()
  const q = params.get('q')?.trim()
  const { city } = useCinema()
  return q ? <SearchResults q={q} key={q} /> : <NowShowing key={city} />
}
