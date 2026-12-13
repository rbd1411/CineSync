import { useEffect, useState, useRef } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Play, Star, ExternalLink, MapPin, Users } from 'lucide-react'
import { archiveDetails, day, runtime, useCinema, type Movie } from '../services/api'
import { Poster } from '../components/MovieCard'
import { Times } from './Theatres'

export default function MovieDetail() {
  const { id = '' } = useParams()
  const { shows, movies, city, choose } = useCinema()
  const [params] = useSearchParams()
  const [archive, setArchive] = useState<Movie>()
  const [failed, setFailed] = useState(!/^tt\d+$/.test(id))
  const local = movies.find((m) => String(m.id) === id || m.imdb === id)
  const m = local || archive
  const list = shows.filter((s) => s.movie === m?.id)
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    if (local || !/^tt\d+$/.test(id)) return
    const req = new AbortController()
    archiveDetails(id, req.signal)
      .then((movie) => {
        if (!req.signal.aborted) setArchive(movie)
      })
      .catch(() => {
        if (!req.signal.aborted) setFailed(true)
      })
    return () => req.abort()
  }, [id, local])
  useEffect(() => {
    if (params.has('book') && list.length) requestAnimationFrame(() => ref.current?.scrollIntoView())
  }, [params, list.length])
  if (!m)
    return (
      <div className="empty">
        {failed ? 'Movie details are unavailable.' : 'Loading movie details…'}{' '}
        <Link className="link" to="/">
          All movies
        </Link>
      </div>
    )
  const imdb = m.imdb
    ? 'https://www.imdb.com/title/' + m.imdb + '/'
    : 'https://www.imdb.com/find/?q=' + encodeURIComponent(m.name + ' ' + m.year)
  const trailer =
    m.trailer ||
    'https://www.youtube.com/results?search_query=' +
      encodeURIComponent(m.name + ' ' + m.year + ' official trailer')
  return (
    <main>
      <section className="detail">
        {m.cover && <img className="backdrop" src={m.cover} alt="" />}
        <div className="wrap detail-info">
          <Poster movie={m} />
          <div>
            <h1>{m.name}</h1>
            <p>
              {[m.year, runtime(m.runtime), m.certificate, m.genre?.replaceAll('/', ' • ')]
                .filter(Boolean)
                .join('   ·   ')}
            </p>
            {m.language && <p>{m.language}</p>}
            <a href={imdb} className="score" target="_blank" rel="noreferrer">
              <span>IMDb</span>
              <Star size={17} fill="#f4c852" color="#f4c852" />
              {m.score ? m.score + '/10' : 'View on IMDb'}
              <ExternalLink size={13} />
            </a>
            <div className="actions">
              {list.length > 0 && (
                <button
                  className="primary"
                  onClick={() => ref.current?.scrollIntoView({ behavior: 'smooth' })}
                >
                  Book tickets
                </button>
              )}
              <a
                href={trailer}
                target="_blank"
                rel="noreferrer"
                className={list.length ? 'trail' : 'primary'}
              >
                <Play size={15} fill="currentColor" />
                {m.trailer ? 'Watch trailer' : 'Find trailer'}
              </a>
            </div>
          </div>
        </div>
      </section>
      <div className="wrap page info">
        {!list.length && (
          <div className="availability">
            <MapPin size={19} />
            <div>
              <strong>No screenings listed in {city}</strong>
              {m.cities.length > 0 && <p>Showing in {m.cities.join(', ')}</p>}
            </div>
            <button onClick={choose} className="link">
              Change city
            </button>
          </div>
        )}
        {m.description && (
          <>
            <h2>About the movie</h2>
            <p className="synopsis">{m.description}</p>
          </>
        )}
        {!!m.cast?.length && (
          <>
            <h2>Cast</h2>
            <div className="cast">
              {m.cast.map((name) => (
                <span key={name}>{name}</span>
              ))}
            </div>
          </>
        )}
        {m.director && <p className="muted director">Directed by {m.director}</p>}
        {list.length > 0 && (
          <section ref={ref} className="times">
            <div className="between">
              <h2>Choose a theatre in {city}</h2>
              <button className="link" onClick={choose}>
                Change city
              </button>
            </div>
            <p className="muted">
              {day(list[0].day)} · Select a showtime to try the demo seat map.{' '}
              <a href={list[0].source} className="link" target="_blank" rel="noreferrer">
                Check live listings ↗
              </a>
            </p>
            <Link to={'/group-seats?movie=' + m.id} className="group-invite">
              <Users size={19} /> Find seats together
            </Link>
            <Times list={list} />
          </section>
        )}
      </div>
    </main>
  )
}
