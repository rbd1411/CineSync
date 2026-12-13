import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowRight, CalendarDays, ChevronDown, MapPin, Minus, Plus, Users, Armchair } from 'lucide-react'
import { api, day, time, useCinema } from '../services/api'
import './GroupSeats.css'

interface Match {
  showId: number
  total: number
  seatIds: number[]
  labels: string[]
  layout: string[]
}
const preferences = { CENTRE: 'Centre', AISLE: 'Aisle', FRONT: 'Front', BACK: 'Back' }
const money = (amount: number) => '₹' + amount.toLocaleString('en-IN')

function Preview({ layout }: { layout: string[] }) {
  return (
    <div className="mini-map" aria-hidden="true">
      {layout.map((line, r) => (
        <div key={r}>
          {Array.from(line, (cell, c) => <i key={c} data-seat={cell} />)}
        </div>
      ))}
    </div>
  )
}

export default function GroupSeats() {
  const { city, choose, movies, shows } = useCinema()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const results = useRef<HTMLElement>(null)
  const films = movies.filter((m) => m.cities.includes(city))
  const movie = films.find((m) => String(m.id) === params.get('movie')) ??
    films.find((m) => m.name === 'Eetha') ?? films[0]
  const dates = [...new Set(shows.filter((s) => s.movie === movie.id).map((s) => s.day))].sort()
  const date = dates.find((d) => d === params.get('day')) ?? dates[0]
  const group = Number(params.get('size'))
  const size = Number.isInteger(group) && group >= 2 && group <= 10 ? group : 4
  const budget = params.get('budget') || ''
  const from = params.get('from') || '00:00'
  const to = params.get('to') || '23:59'
  const preference = Object.keys(preferences).find((p) => p === params.get('preference')) || 'CENTRE'
  const sort = params.get('sort') || 'best'
  const [retry, setRetry] = useState(0)
  const [response, setResponse] = useState<{ query: string; matches?: Match[] }>()
  const query = new URLSearchParams({
    city, movie: String(movie.id), day: date, size: String(size), from, to, preference,
    ...(budget ? { budget } : {}),
  }).toString()
  const invalid = from > to ? 'Choose an end time after the start time.'
    : budget && (!/^\d{1,8}$/.test(budget) || Number(budget) < 1) ? 'Enter a positive budget in rupees.' : ''

  function update(changes: Record<string, string>) {
    const next = new URLSearchParams(params)
    Object.entries(changes).forEach(([key, value]) => value ? next.set(key, value) : next.delete(key))
    setParams(next, { replace: true })
  }

  useEffect(() => {
    if (invalid) return
    const c = new AbortController()
    const timeout = window.setTimeout(() => {
      api.get<Match[]>('/cinema/group-seats?' + query, { signal: c.signal })
        .then(({ data }) => {
          if (!c.signal.aborted) setResponse({ query, matches: data })
        })
        .catch(() => {
          if (!c.signal.aborted) setResponse({ query })
        })
    }, 200)
    return () => {
      clearTimeout(timeout)
      c.abort()
    }
  }, [query, retry, invalid])

  const byShow = new Map(shows.map((s) => [s.id, s]))
  const ready = response?.query === query
  const matches = ready ? [...(response.matches || [])] : []
  if (sort === 'price') matches.sort((a, b) => a.total - b.total)
  if (sort === 'time') matches.sort((a, b) => byShow.get(a.showId)!.time.localeCompare(byShow.get(b.showId)!.time))

  function review(match: Match) {
    sessionStorage.setItem('selection.' + match.showId, JSON.stringify(match.seatIds))
    sessionStorage.setItem('finder.' + match.showId, '/group-seats?' + params)
    navigate('/book/' + match.showId)
  }

  return (
    <main className="wrap finder">
      <div className="finder-head">
        <div>
          <h1>Smart group seat finder</h1>
          <p className="muted">Compare shows and find seats together in the same row.</p>
        </div>
        <button onClick={choose}><MapPin size={17} />{city}<ChevronDown size={16} /></button>
      </div>
      <div className="finder-body">
        <form className="finder-form" onSubmit={(e) => {
          e.preventDefault()
          if (!invalid) results.current?.scrollIntoView({ behavior: 'smooth' })
        }}>
          <label>Movie
            <select value={movie.id} onChange={(e) => update({ movie: e.target.value, day: '' })}>
              {films.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </label>
          {dates.length > 1 ? (
            <label>Date
              <select value={date} onChange={(e) => update({ day: e.target.value })}>
                {dates.map((d) => <option key={d} value={d}>{day(d)}</option>)}
              </select>
            </label>
          ) : <div className="finder-date"><CalendarDays size={16} />{day(date)}</div>}
          <div className="between group-counter">
            <span><Users size={18} />Group size</span>
            <div>
              <button type="button" aria-label="Remove one person" disabled={size <= 2}
                onClick={() => update({ size: String(size - 1) })}><Minus size={16} /></button>
              <output aria-label="People">{size}</output>
              <button type="button" aria-label="Add one person" disabled={size >= 10}
                onClick={() => update({ size: String(size + 1) })}><Plus size={16} /></button>
            </div>
          </div>
          <label>Total budget (₹)
            <input inputMode="numeric" placeholder="Any budget" maxLength={8} value={budget}
              onChange={(e) => update({ budget: e.target.value })} />
          </label>
          <div className="finder-times">
            <label>From<input type="time" value={from} onChange={(e) => update({ from: e.target.value })} /></label>
            <label>To<input type="time" value={to} onChange={(e) => update({ to: e.target.value })} /></label>
          </div>
          <fieldset>
            <legend>Preferred position</legend>
            <div>
              {Object.entries(preferences).map(([key, title]) => (
                <button type="button" key={key} aria-pressed={preference === key}
                  onClick={() => update({ preference: key })}>{title}</button>
              ))}
            </div>
          </fieldset>
          {invalid && <p role="alert" className="error">{invalid}</p>}
          <button className="primary" disabled={!!invalid}>
            View matches <ArrowRight size={17} />
          </button>
          <button type="button" className="link" onClick={() => setParams({ movie: String(movie.id) }, { replace: true })}>
            Reset filters
          </button>
        </form>
        <section ref={results} className="finder-results" aria-label="Matching shows">
          <div className="between finder-summary">
            <h2 aria-live="polite">{!ready || invalid || !response.matches ? movie.name :
              matches.length + (matches.length === 1 ? ' show' : ' shows') + ' for ' + size}</h2>
            <select aria-label="Sort results" value={sort} onChange={(e) => update({ sort: e.target.value })}>
              <option value="best">Best match</option>
              <option value="price">Lowest price</option>
              <option value="time">Earliest show</option>
            </select>
          </div>
          <p className="muted">Demo seating · Green seats are suggested for your group. Dark grey seats are reserved.</p>
          {invalid ? <div className="finder-message">Check your filters to see matching shows.</div>
            : !ready ? <div className="finder-message" role="status">Checking nearby theatres…</div>
            : !response.matches ? (
              <div className="finder-message" role="alert">
                Unable to check seats.{' '}
                <button className="link" onClick={() => { setResponse(undefined); setRetry(retry + 1) }}>Retry</button>
              </div>
            ) : !matches.length ? (
              <div className="finder-message">
                <Armchair size={34} />
                <h3>No seats together for {size}</h3>
                <p>Try a wider time range, a higher budget or another movie.</p>
                <button className="link" onClick={() => update({ from: '', to: '', budget: '' })}>
                  Show all times and prices
                </button>
              </div>
            ) : matches.map((match) => {
              const show = byShow.get(match.showId)!
              return (
                <article className="seat-match" key={match.showId}>
                  <Preview layout={match.layout} />
                  <div className="match-detail">
                    <div><strong>{time(show.time)}</strong><small>{show.format}</small></div>
                    <h3>{show.theatre}</h3>
                    <span><Armchair size={17} />{match.labels[0]} – {match.labels.at(-1)} · {size} together</span>
                  </div>
                  <div className="match-action">
                    <div><strong>{money(match.total)}</strong><small>{money(show.price)} × {size}</small></div>
                    <button className="primary" onClick={() => review(match)}>Review seats <ArrowRight size={15} /></button>
                  </div>
                </article>
              )
            })}
        </section>
      </div>
    </main>
  )
}
